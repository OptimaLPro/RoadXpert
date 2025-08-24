import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Webcam } from "@/utils/webcam";
import { detectVideo } from "@/utils/detect";
import { useAlerts } from "@/hooks/useAlerts.js";
import { useRuntime } from "@/contexts/RuntimeContext";
import TopBar from "./TopBar/TopBar";
import ButtomBar from "./BottomBar/BottomBar";

const WebcamDialog = ({ cameraRef, model, canvasRef }) => {
  const [open, setOpen] = useState(true);
  const [cameraViewMode, setCameraViewMode] = useState('contain'); // 'contain' or 'cover'
  
  const webcamRef = useRef(new Webcam());
  const WebcamRef = useRef(null);
  const detectionActiveRef = useRef(true);
  
  const { runtime } = useRuntime(); // Get runtime context
  
  // Performance optimization: Reduce canvas update frequency
  const lastUpdateRef = useRef(0);
  const updateThrottleRef = useRef(null);

  // Get alert functions from context
  const {
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    sensitivity,
    roiVisibility,
    voiceModes,
    getClassIdFromName
  } = useAlerts();
  
  // Mobile detection for FPS limiting - memoized
  const isTouchDevice = useMemo(() => {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0;
  }, []);

  // Get current performance level and FPS limit - memoized and cached
  const getCurrentFpsLimit = useCallback(() => {
    try {
      const savedPerformanceLevel = localStorage.getItem('modelPerformanceLevel') || 'normal';
      
      // Performance levels mapping (matching AlertManagement.jsx)
      const performanceLevels = {
        unlimited: { runtime: 'webgl', maxFps: null },
        amazing: { runtime: 'webgl', maxFps: 10 }, // Always 10 FPS for Amazing mode
        normal: { runtime: 'wasm', maxFps: null }
      };
      
      const currentLevel = performanceLevels[savedPerformanceLevel];
      const maxFps = currentLevel?.maxFps;
      
      return maxFps;
    } catch (error) {
      console.warn('Error getting FPS limit:', error);
      return null;
    }
  }, []);

  // Create alert functions object - memoized to prevent re-creation
  const alertFunctions = useMemo(() => ({
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    roiVisibility
  }), [isUserEnabledForBox, isUserEnabledForFocus, isUserEnabledForVoice, isUserEnabledForRoi, getUserOnMove, roiVisibility]);

  // Function to restart detection - memoized
  const restartDetection = useCallback(() => {
    if (cameraRef.current && !cameraRef.current.paused && !cameraRef.current.ended) {
      const maxFps = getCurrentFpsLimit();
      detectVideo(
        cameraRef.current,
        model,
        WebcamRef.current,
        detectionActiveRef,
        (fps) => window.updateVideoFps?.(fps),
        alertFunctions,
        sensitivity,
        maxFps,
        voiceModes, 
        getClassIdFromName 
      );
    }
  }, [cameraRef, model, alertFunctions, sensitivity, voiceModes, getClassIdFromName, getCurrentFpsLimit]);

  // Handle camera view mode toggle - memoized
  const handleCameraViewToggle = useCallback(() => {
    setCameraViewMode(prevMode => prevMode === 'contain' ? 'cover' : 'contain');
  }, []);

  useEffect(() => {
    if (!open) {
      cameraRef.current && webcamRef.current.close(cameraRef.current);
      return;
    }
    const t = setTimeout(() => {
      cameraRef.current && webcamRef.current.open(cameraRef.current);
    }, 100);
    return () => clearTimeout(t);
  }, [open, cameraRef]);

  // Restart detection when model/runtime changes
  useEffect(() => {
    if (model.net && open) {
      // Longer delay to ensure backend switch is fully complete
      setTimeout(() => {
        restartDetection();
      }, 200);
    }
  }, [model.net, runtime, open]);

  // Update movement tracking state when state changes
  useEffect(() => {
    // Update global state for any components that need it
    window.movementTrackingState = {
      enabled: isMovementTrackingEnabled,
      isMoving: isUserOnMove
    };
  }, [isMovementTrackingEnabled, isUserOnMove]);

  // Force re-render when camera view mode changes or video dimensions change
  useEffect(() => {
    const handleResize = () => {
      // Force a re-render to recalculate canvas styles for any mode
      if (WebcamRef.current) {
        const newStyles = getCanvasStyles();
        Object.assign(WebcamRef.current.style, newStyles);
      }
    };

    const handleVideoResize = () => {
      if (cameraRef.current && WebcamRef.current) {
        // Wait a bit for video dimensions to be available
        setTimeout(() => {
          const newStyles = getCanvasStyles();
          Object.assign(WebcamRef.current.style, newStyles);
        }, 100);
      }
    };

    // Listen for window resize
    window.addEventListener('resize', handleResize);
    
    // Listen for video metadata loaded (when video dimensions become available)
    if (cameraRef.current) {
      cameraRef.current.addEventListener('loadedmetadata', handleVideoReady);
      cameraRef.current.addEventListener('canplay', handleVideoReady);
      cameraRef.current.addEventListener('playing', handleVideoReady);
    }

    // Cleanup
    return () => {
      clearInterval(interval);
      if (updateThrottleRef.current) {
        clearTimeout(updateThrottleRef.current);
      }
      if (cameraRef.current) {
        cameraRef.current.removeEventListener('loadedmetadata', handleVideoResize);
        cameraRef.current.removeEventListener('resize', handleVideoResize);
      }
    };
  }, [cameraViewMode]);

  // Force canvas style recalculation when camera view mode changes
  useEffect(() => {
    if (WebcamRef.current && cameraRef.current) {
      // Wait a bit to ensure video is properly rendered in new mode
      setTimeout(() => {
        const newStyles = getCanvasStyles();
        Object.assign(WebcamRef.current.style, newStyles);
      }, 150);
    }
  }, [cameraViewMode]);

  // Optimized canvas styles calculation
  const getCanvasStyles = useCallback(() => {
    const video = cameraRef.current;
    
    // PWA-friendly video ready detection
    const isVideoReady = video && 
                        video.videoWidth > 0 && 
                        video.videoHeight > 0 && 
                        (video.readyState >= 1 || video.currentTime > 0);

    if (cameraViewMode === 'contain') {
      return {
        ...baseStyles,
        width: "100%",
        objectFit: "contain",
      };
    } else {
      return {
        ...baseStyles,
        width: "100%",
        height: "100%",
        objectFit: "cover",
      };
    }
  };

  const getCanvasStyles = () => {
    // Get video and screen dimensions
    const video = cameraRef.current;
    const containerWidth = window.innerWidth;
    const containerHeight = window.innerHeight;

    // Fallback if video is not ready, returning only positioning styles
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return {
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        pointerEvents: "none",
        display: "block",
      };
    }


    if (cameraViewMode === 'contain') {
        // 2. Get the max video dimension
        const maxVideoDimension = Math.max(video.clientWidth, video.clientHeight);
    
        // 3. Cap it at the screen height to get the final size
        const canvasSize = Math.min(maxVideoDimension, containerHeight);
    
        // --- Return the final, clean styles ---
        return {
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: `${canvasSize}px`,
          height: `${canvasSize}px`,
          pointerEvents: "none",
        };
    }else{
      return {
        position: "absolute",
        top: "50%",
        left: "50%",
        height: "100%",
        transform: "translate(-50%, -50%)",
        pointerEvents: "none",
        display: "block",
      };
    }

  };

  return (
    <>
      <div className="relative flex flex-col h-screen">
        <TopBar 
          cameraViewMode={cameraViewMode}
          onCameraViewToggle={handleCameraViewToggle}
        />
        <div className={containerClass}>
          <video
            autoPlay
            muted
            playsInline
            webkit-playsinline="true"
            style={videoStyles}
            ref={cameraRef}
            onPlay={restartDetection}
          />
          <canvas
            ref={WebcamRef}
            width={model.inputShape[1]}
            height={model.inputShape[2]}  
            style={getCanvasStyles()}
          />
        </div>
        <ButtomBar />
      </div>
    </>
  );
};

export default React.memo(WebcamDialog);
