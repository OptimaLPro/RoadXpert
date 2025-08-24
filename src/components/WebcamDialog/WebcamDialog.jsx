import React, { useState, useEffect, useRef } from "react";
import { Webcam } from "@/utils/webcam";
import { detectVideo } from "@/utils/detect";
import { useAlerts } from "@/hooks/useAlerts.js";
import { useRuntime } from "@/contexts/RuntimeContext";
import { useLocation } from "@/contexts/LocationContext";
import TopBar from "./TopBar/TopBar";
import ButtomBar from "./BottomBar/BottomBar";
import * as tf from "@tensorflow/tfjs";

const WebcamDialog = ({ cameraRef, model, canvasRef }) => {
  const [open, setOpen] = useState(true);
  const [cameraViewMode, setCameraViewMode] = useState('contain'); // 'contain' or 'cover'
  const webcam = new Webcam();
  const WebcamRef = useRef(null);
  const detectionActiveRef = useRef(true);
  const { runtime } = useRuntime(); // Get runtime context
  const { isMovementTrackingEnabled, isUserOnMove } = useLocation(); // Get movement state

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
  
  // Mobile detection for FPS limiting
  const isTouchDevice = () => {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0;
  };

  // Get current performance level and FPS limit
  const getCurrentFpsLimit = () => {
    try {
      const savedPerformanceLevel = localStorage.getItem('modelPerformanceLevel') || 'normal';
      
      // Performance levels mapping (matching AlertManagement.jsx)
      const performanceLevels = {
        unlimited: { runtime: 'webgl', maxFps: null },
        amazing: { runtime: 'webgl', maxFps: 15 }, // Always 15 FPS for Amazing mode
        normal: { runtime: 'wasm', maxFps: null }
      };
      
      const currentLevel = performanceLevels[savedPerformanceLevel];
      const maxFps = currentLevel?.maxFps;
      
      return maxFps;
    } catch (error) {
      console.warn('Error getting FPS limit:', error);
      return null;
    }
  };

  // Create alert functions object to pass to detect functions
  const alertFunctions = {
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    roiVisibility
  };

  // Function to restart detection
  const restartDetection = () => {
    if (cameraRef.current && !cameraRef.current.paused && !cameraRef.current.ended) {
      const maxFps = getCurrentFpsLimit();
      detectVideo(
        cameraRef.current,
        model,
        WebcamRef.current,
        detectionActiveRef,
        (fps) => {
          // Safe FPS callback that checks if the global function exists
          if (window.updateVideoFps && typeof window.updateVideoFps === 'function') {
            window.updateVideoFps(fps);
          }
        },
        alertFunctions,
        sensitivity,
        maxFps, // Add FPS limiting
        voiceModes, // Pass voice modes
        getClassIdFromName // Pass getClassIdFromName function
      );
    }
  };

  // Handle camera view mode toggle
  const handleCameraViewToggle = () => {
    setCameraViewMode(prevMode => prevMode === 'contain' ? 'cover' : 'contain');
  };

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        if (cameraRef.current) {
          webcam.open(cameraRef.current);
        }
      }, 100);
      return () => clearTimeout(timer);
    } else {
      if (cameraRef.current) {
        webcam.close(cameraRef.current);
      }
    }
  }, [open, cameraRef, webcam]);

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
      // Force a re-render to recalculate canvas styles
      if (WebcamRef.current && cameraViewMode === 'cover') {
        const newStyles = getCanvasStyles();
        Object.assign(WebcamRef.current.style, newStyles);
      }
    };

    const handleVideoResize = () => {
      if (cameraRef.current && WebcamRef.current && cameraViewMode === 'cover') {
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
      cameraRef.current.addEventListener('loadedmetadata', handleVideoResize);
      cameraRef.current.addEventListener('resize', handleVideoResize);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (cameraRef.current) {
        cameraRef.current.removeEventListener('loadedmetadata', handleVideoResize);
        cameraRef.current.removeEventListener('resize', handleVideoResize);
      }
    };
  }, [cameraViewMode]);

  // Get video and canvas styles based on view mode
  const getVideoStyles = () => {
    const baseStyles = {
      pointerEvents: "none",
      backgroundColor: "transparent",
    };

    if (cameraViewMode === 'contain') {
      return {
        ...baseStyles,
        width: "100%",
        height: "100%",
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
    if (cameraViewMode === 'contain') {
      return {
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        maxWidth: "100%",
        maxHeight: "100%",
        width: "auto",
        height: "auto",
        pointerEvents: "none",
      };
    } else {
      // For cover mode, we need to calculate the proper canvas dimensions
      // to match the video's visible area after cropping
      const video = cameraRef.current;
      if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
        // Fallback if video dimensions aren't available yet
        return {
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        };
      }

      // Get the container dimensions (screen dimensions)
      const containerWidth = window.innerWidth;
      const containerHeight = window.innerHeight;
      
      // Calculate video aspect ratio
      const videoAspectRatio = video.videoWidth / video.videoHeight;
      const containerAspectRatio = containerWidth / containerHeight;
      
      let canvasWidth, canvasHeight, canvasLeft, canvasTop;
      
      if (videoAspectRatio > containerAspectRatio) {
        // Video is wider than container - video will be cropped horizontally
        // Canvas should match the container height and be centered horizontally
        canvasHeight = containerHeight;
        canvasWidth = containerHeight * videoAspectRatio;
        canvasLeft = (containerWidth - canvasWidth) / 2;
        canvasTop = 0;
      } else {
        // Video is taller than container - video will be cropped vertically
        // Canvas should match the container width and be centered vertically
        canvasWidth = containerWidth;
        canvasHeight = containerWidth / videoAspectRatio;
        canvasLeft = 0;
        canvasTop = (containerHeight - canvasHeight) / 2;
      }

      return {
        position: "absolute",
        left: `${canvasLeft}px`,
        top: `${canvasTop}px`,
        width: `${canvasWidth}px`,
        height: `${canvasHeight}px`,
        pointerEvents: "none",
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
        <div className={`flex-1 relative ${cameraViewMode === 'contain' ? 'flex items-center justify-center' : ''}`}>
          <video
            autoPlay
            muted
            playsInline
            webkit-playsinline="true"
            style={getVideoStyles()}
            ref={cameraRef}
            onPlay={() => restartDetection()}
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

export default WebcamDialog;
