import { alertsOnFrame } from "@/alerts/alertsManager";
import { roiMap, classToRoiTypeMap } from "@/alerts/roiMap"; // ROI definitions
import * as tf from "@tensorflow/tfjs";

const loadedLabelsCache = {};

const getLabels = async (modelName) => {
  if (!loadedLabelsCache[modelName]) {
    const url = `/${modelName}_web_model/labels.json`;
    loadedLabelsCache[modelName] = await fetch(url).then((res) => res.json());
  }
  return loadedLabelsCache[modelName];
};

/**
 * Preprocess image / frame before forwarded into the model
 * @param {HTMLVideoElement|HTMLImageElement} source
 * @param {Number} modelWidth
 * @param {Number} modelHeight
 * @returns input tensor, xRatio and yRatio
 */
const preprocess = (source, modelWidth, modelHeight) => {
  let xRatio, yRatio;

  const input = tf.tidy(() => {
    const img = tf.browser.fromPixels(source);
    const [h, w] = img.shape.slice(0, 2);
    const maxSize = Math.max(w, h);
    const imgPadded = img.pad([
      [0, maxSize - h],
      [0, maxSize - w],
      [0, 0],
    ]);

    xRatio = maxSize / w;
    yRatio = maxSize / h;

    return tf.image
      .resizeBilinear(imgPadded, [modelWidth, modelHeight])
      .div(255.0)
      .expandDims(0);
  });

  return [input, xRatio, yRatio];
};

// Performance optimization: Cache canvas context and reduce lookup calls
let canvasContextCache = new WeakMap();

const getCanvasContext = (canvasRef) => {
  if (!canvasContextCache.has(canvasRef)) {
    canvasContextCache.set(canvasRef, canvasRef.getContext("2d"));
  }
  return canvasContextCache.get(canvasRef);
};

/**
 * renderROIs draws ROI polygons (from the roiMap) on the given canvas.
 * Only draws ROI areas that have at least one class with ROI enabled.
 */
function renderROIs(
  canvasRef,
  roiMap,
  isUserEnabledForRoi = null,
  roiVisibility = true
) {
  // Early exit for performance - avoid all processing if ROI is disabled globally
  if (!roiVisibility || !isUserEnabledForRoi) {
    return;
  }

  const ctx = getCanvasContext(canvasRef); // Use cached context

  // Cache the active ROI areas to avoid recalculating every frame
  // Only recalculate if we haven't cached this combination before
  const roiCacheKey = `roi_visibility_${roiVisibility}`;
  if (!renderROIs._cache || renderROIs._lastCacheKey !== roiCacheKey) {
    const activeRoiAreas = new Set();

    // Check all classes to see which ROI areas have at least one enabled class
    Object.entries(classToRoiTypeMap).forEach(([className, roiType]) => {
      if (isUserEnabledForRoi(className)) {
        activeRoiAreas.add(roiType);
      }
    });

    // Cache the results
    renderROIs._cache = activeRoiAreas;
    renderROIs._lastCacheKey = roiCacheKey;
  }

  const activeRoiAreas = renderROIs._cache;

  // Performance optimization: Batch canvas operations
  ctx.save();

  // Only draw ROI areas that have at least one enabled class
  Object.entries(roiMap).forEach(([roiType, roiData]) => {
    if (!activeRoiAreas.has(roiType)) {
      return; // Skip this ROI area if no classes are enabled for it
    }

    const roi = roiData;
    if (!roi || !roi.points || roi.points.length < 3) return;

    ctx.save();
    
    // Fill ROI area with transparent white
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    const pts = roi.points;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.fill();
    
    // Draw bold white border (no dashes)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = 3;
    ctx.setLineDash([]); // No dashes - solid line
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    // Calculate center position for ROI label
    const minX = Math.min(...pts.map(p => p.x));
    const maxX = Math.max(...pts.map(p => p.x));
    const minY = Math.min(...pts.map(p => p.y));
    const maxY = Math.max(...pts.map(p => p.y));
    const centerX = (minX + maxX) / 2;
    
    // Draw ROI label with white text and semi-transparent background
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.font = "bold 12px Arial";
    const textMetrics = ctx.measureText(roiType);
    const textWidth = textMetrics.width;
    const textHeight = 16;
    
    // Position based on ROI type
    let bgY, textY;
    if (roiType === "topScreen") {
      // Bottom middle for topScreen
      bgY = maxY - textHeight - 5;
      textY = bgY + 3; // Position text inside the background rectangle
    } else {
      // Top middle for other ROIs
      bgY = minY + 5;
      textY = bgY + 3; // Position text inside the background rectangle
    }
    
    // Center the text horizontally (no background)
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillText(roiType, centerX - textWidth / 2, textY);
    ctx.restore();
  });

  ctx.restore();
}

/**
 * The detect function runs inference on an image/video source,
 * renders bounding boxes, overlays ROIs, and triggers a voice alert if needed.
 */
export const detect = async (
  source,
  model,
  canvasRef,
  callback = () => {},
  alertFunctions = null,
  sensitivity = 0.3, // Confidence threshold (0.2 to 0.9)
  voiceModes = {},
  getClassIdFromName = null
) => {
  if (source.paused || source.onended) {
    callback();
    return;
  }

  // Safety check: ensure model and model.net exist
  if (!model || !model.net) {
    console.warn("Model not ready for detection");
    callback();
    return;
  }

  tf.engine().startScope();
  try {
    const labels = await getLabels(model.name);
    const numClass = labels.length;

    const [modelWidth, modelHeight] = model.inputShape.slice(1, 3);
    const [input, xRatio, yRatio] = preprocess(source, modelWidth, modelHeight);

    const inferenceStartTime = performance.now();
    const res = model.net.execute(input);
    await res.data();
    const inferenceEndTime = performance.now();

    const inferenceTime = (inferenceEndTime - inferenceStartTime).toFixed(2);

    const transRes = res.transpose([0, 2, 1]);
    const boxes = tf.tidy(() => {
      const w = transRes.slice([0, 0, 2], [-1, -1, 1]);
      const h = transRes.slice([0, 0, 3], [-1, -1, 1]);
      const x1 = tf.sub(transRes.slice([0, 0, 0], [-1, -1, 1]), tf.div(w, 2));
      const y1 = tf.sub(transRes.slice([0, 0, 1], [-1, -1, 1]), tf.div(h, 2));
      return tf.concat([y1, x1, tf.add(y1, h), tf.add(x1, w)], 2).squeeze();
    });

    const [scores, classes] = tf.tidy(() => {
      const rawScores = transRes
        .slice([0, 0, 4], [-1, -1, numClass])
        .squeeze(0);
      return [rawScores.max(1), rawScores.argMax(1)];
    });

    const nms = await tf.image.nonMaxSuppressionAsync(
      boxes,
      scores,
      500,
      0.45,
      sensitivity // Use dynamic sensitivity as confidence threshold
    );

    // Access data before disposing tensors
    const boxes_data = boxes.gather(nms, 0).dataSync();
    const scores_data = scores.gather(nms, 0).dataSync();
    const classes_data = classes.gather(nms, 0).dataSync();

    const ctx = getCanvasContext(canvasRef); // Use cached context
    
    // Performance optimization: Single clear operation
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    
    // 2) overlay ROIs
    renderROIs(
      canvasRef,
      roiMap,
      alertFunctions?.isUserEnabledForRoi,
      alertFunctions?.roiVisibility
    );

    // Only run alerts if alert functions are provided
    if (alertFunctions) {
      const {
        isUserEnabledForBox,
        isUserEnabledForFocus,
        isUserEnabledForVoice,
        isUserEnabledForRoi,
        getUserOnMove,
      } = alertFunctions;

      alertsOnFrame(
        canvasRef,
        boxes_data,
        scores_data,
        classes_data,
        [xRatio, yRatio],
        labels,
        isUserEnabledForBox,
        isUserEnabledForFocus,
        isUserEnabledForVoice,
        isUserEnabledForRoi,
        getUserOnMove,
        voiceModes,
        getClassIdFromName
      );
    }

    // Clean up tensors
    input.dispose();
    res.dispose();
    transRes.dispose();
    boxes.dispose();
    scores.dispose();
    classes.dispose();
    nms.dispose();
  } catch (error) {
    console.error("Detection error:", error);
  } finally {
    tf.engine().endScope();
    callback();
  }
};

// Global detection ID counter to manage detection loops
let globalDetectionId = 0;

// FPS History Management
const FPS_HISTORY_KEY = "fpsHistory";
const MAX_FPS_HISTORY = 10; // Keep last 10 measurements

const saveFpsToHistory = (fps, frameRuntime, runtime) => {
  try {
    const history = JSON.parse(localStorage.getItem(FPS_HISTORY_KEY) || "[]");

    // Add new measurement
    const newEntry = {
      fps: parseFloat(fps),
      frameRuntime: parseFloat(frameRuntime),
      runtime: runtime,
      timestamp: Date.now(),
    };

    history.push(newEntry);

    // Keep only last MAX_FPS_HISTORY entries
    if (history.length > MAX_FPS_HISTORY) {
      history.splice(0, history.length - MAX_FPS_HISTORY);
    }

    localStorage.setItem(FPS_HISTORY_KEY, JSON.stringify(history));

    // Update global performance data with running averages
    const currentRuntimeEntries = history.filter(
      (entry) => entry.runtime === runtime
    );
    if (currentRuntimeEntries.length > 0) {
      const avgFps =
        currentRuntimeEntries.reduce((sum, entry) => sum + entry.fps, 0) /
        currentRuntimeEntries.length;
      const avgFrameTime =
        currentRuntimeEntries.reduce(
          (sum, entry) => sum + entry.frameRuntime,
          0
        ) / currentRuntimeEntries.length;

      window.globalPerformanceData = {
        fps: avgFps.toFixed(2),
        frame_runtime: avgFrameTime.toFixed(2),
        sampleCount: currentRuntimeEntries.length,
        runtime: runtime,
        lastUpdated: Date.now(),
      };
    }


  } catch (error) {
    console.error("Error saving FPS history:", error);
  }
};

const getFpsHistory = (runtime = null) => {
  try {
    const history = JSON.parse(localStorage.getItem(FPS_HISTORY_KEY) || "[]");
    return runtime
      ? history.filter((entry) => entry.runtime === runtime)
      : history;
  } catch (error) {
    console.error("Error loading FPS history:", error);
    return [];
  }
};



// Global function to clear ROI rendering cache
window.clearRoiCache = () => {
  if (renderROIs._cache) {
    delete renderROIs._cache;
    delete renderROIs._lastCacheKey;
  }
};

/**
 * Force stop all detection loops - useful when switching runtimes
 */
export const stopAllDetection = () => {
  const previousId = globalDetectionId;
  globalDetectionId = 999999; // Set to a high number to stop all current loops
  return previousId;
};

/**
 * Reset detection ID counter
 */
export const resetDetectionId = () => {
  globalDetectionId = 0;
};

/**
 * Function to detect video from every source.
 * @param {HTMLVideoElement} vidSource video source
 * @param {tf.GraphModel} model loaded YOLOv8 tensorflow.js model
 * @param {HTMLCanvasElement} canvasRef canvas reference
 * @param {React.MutableRefObject} activeRef reference to detection active state
 * @param {Function} setPerformanceData callback for performance metrics
 * @param {Object} alertFunctions alert system functions
 * @param {number} sensitivity confidence threshold (0.2 to 0.9)
 * @param {number|null} maxFps maximum FPS limit for mobile heat management
 * @param {Object} voiceModes voice modes configuration object
 * @param {function} getClassIdFromName function to get class ID from class name
 */
export const detectVideo = (
  vidSource,
  model,
  canvasRef,
  activeRef,
  setPerformanceData = null,
  alertFunctions = null,
  sensitivity = 0.5, // Confidence threshold (0.2 to 0.9)
  maxFps = null, // FPS limit for mobile optimization
  voiceModes = {},
  getClassIdFromName = null
) => {
  // Create a unique ID for this detection loop
  const currentDetectionId = ++globalDetectionId;
  const sourceInfo = vidSource.src
    ? `Video(${vidSource.src.split("/").pop()})`
    : "Camera";
  const currentBackend = tf.getBackend();



  // FPS limiting setup
  const minFrameTime = maxFps ? 1000 / maxFps : 0;

  let lastFrameTime = performance.now();
  let frameCount = 0; // Count frames to average over
  let runtimeSum = 0; // Sum the delta times for the current batch
  let callbackCount = 0; // Separate counter for reducing callback frequency

  // Global accumulators for all processed frames
  let totalFrameCount = 0;
  let totalRuntimeSum = 0;

  const detectFrame = async () => {
    // Check if this detection loop should stop (newer one started)
    if (currentDetectionId !== globalDetectionId) {
      const ctx = canvasRef.getContext("2d");
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      return;
    }

    // If detection is inactive, update the global_frame_runtime once and stop.
    if (!activeRef.current) {
      if (setPerformanceData && totalFrameCount > 0) {
        const globalMeanFrameRuntime = totalRuntimeSum / totalFrameCount;
        setPerformanceData((prev) => ({
          ...prev,
          global_frame_runtime: globalMeanFrameRuntime.toFixed(2),
        }));
      }

      // Clear global performance data when detection stops
      if (window.updateGlobalPerformance) {
        delete window.globalPerformanceData;
      }

      const ctx = canvasRef.getContext("2d");
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      return;
    }

    if (vidSource.videoWidth === 0 && vidSource.srcObject === null) {
      const ctx = canvasRef.getContext("2d");
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      return;
    }

    // FPS limiting logic
    const currentTime = performance.now();
    const timeSinceLastFrame = currentTime - lastFrameTime;

    if (maxFps && timeSinceLastFrame < minFrameTime) {
      // Not enough time has passed, schedule for later
      const remainingTime = minFrameTime - timeSinceLastFrame;
      setTimeout(() => {
        if (currentDetectionId === globalDetectionId) {
          requestAnimationFrame(detectFrame);
        }
      }, remainingTime);
      return;
    }

    // Calculate delta time for the current frame
    const delta = currentTime - lastFrameTime;
    lastFrameTime = currentTime;

    // Accumulate frame runtime for both batch and global averages
    frameCount++;
    runtimeSum += delta;
    totalFrameCount++;
    totalRuntimeSum += delta;

    // Update performance data every 5 frames (batch average)
    if (frameCount === 5) {
      const meanFrameRuntime = runtimeSum / frameCount;
      const meanFPS = 1000 / meanFrameRuntime;

      const perfData = {
        fps: meanFPS.toFixed(2),
        frame_runtime: meanFrameRuntime.toFixed(2),
      };

      callbackCount++;

      // Only call FPS callback every 3rd batch (every 15 frames) to reduce overhead
      if (setPerformanceData && callbackCount % 3 === 0) {
        // Call the FPS callback with the calculated FPS
        if (typeof setPerformanceData === "function" && !isNaN(meanFPS)) {
          setPerformanceData(meanFPS.toFixed(2));
        } else {
          // If it's a state setter function, use the old way
          setPerformanceData((prev) => ({
            ...prev,
            ...perfData,
          }));
        }
      }

      // Save to FPS history every 4th batch (every 20 frames) to reduce localStorage overhead
      if (callbackCount % 4 === 0) {
        saveFpsToHistory(
          meanFPS.toFixed(2),
          meanFrameRuntime.toFixed(2),
          currentBackend
        );
      }

      // Reset counters for the next batch of frames
      frameCount = 0;
      runtimeSum = 0;
    }

    // Process detection on the current frame and continue the loop
    detect(
      vidSource,
      model,
      canvasRef,
      () => {
        // Only continue if this is still the active detection loop
        if (currentDetectionId === globalDetectionId) {
          requestAnimationFrame(detectFrame);
        }
      },
      alertFunctions,
      sensitivity,
      voiceModes,
      getClassIdFromName
    );
  };

  detectFrame();
};
