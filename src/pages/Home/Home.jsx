import React, { useRef, useEffect, useState, useMemo, useCallback } from "react";
import BikeAnimation from "@/components/BikeAnimation/BikeAnimation";
import { AuroraBackground } from "@/components/ui/aurora-background";
import ButtonHandler from "@/components/ui/btn-handler";
import { Button } from "@/components/ui/button";
import { SelectModel } from "@/components/ui/combobox";
import RuntimeSelector from "@/components/ui/RuntimeSelector";
import { detect, detectVideo } from "@/utils/detect";
import useLoadModel from "@/hooks/useLoadModel";
import { useRuntime } from "@/contexts/RuntimeContext";
import { useNavigate } from "react-router";
import { useAlerts } from "@/hooks/useAlerts.js";

const Home = () => {
  const { model, loading } = useLoadModel("roadxpert_x1");
  const navigate = useNavigate();
  const [modelName, setModelName] = useState("roadxpert_x1");
  const { runtime } = useRuntime();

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

  // Memoized alert functions object to prevent re-creation
  const alertFunctions = useMemo(() => ({
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    roiVisibility
  }), [isUserEnabledForBox, isUserEnabledForFocus, isUserEnabledForVoice, isUserEnabledForRoi, getUserOnMove, roiVisibility]);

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

  // references
  const imageRef = useRef(null);
  const videoRef = useRef(null);
  const cameraRef = useRef(null);
  const canvasRef = useRef(null);
  // ref לשליטה בלולאת הזיהוי – כאן אנחנו מניחים שהזיהוי תמיד פעיל
  const detectionActiveRef = useRef(true);

  // Function to restart detection for active videos - memoized
  const restartActiveDetection = useCallback(() => {
    const maxFps = getCurrentFpsLimit();
    
    // Check if video elements are playing and restart detection
    if (videoRef.current && !videoRef.current.paused && !videoRef.current.ended) {
      detectVideo(
        videoRef.current,
        model,
        canvasRef.current,
        detectionActiveRef,
        null,
        alertFunctions,
        sensitivity,
        maxFps,
        voiceModes,
        getClassIdFromName
      );
    }
    
    if (cameraRef.current && !cameraRef.current.paused && !cameraRef.current.ended) {
      detectVideo(
        cameraRef.current,
        model,
        canvasRef.current,
        detectionActiveRef,
        null,
        alertFunctions,
        sensitivity,
        maxFps,
        voiceModes,
        getClassIdFromName
      );
    }
  }, [model, alertFunctions, sensitivity, voiceModes, getClassIdFromName, getCurrentFpsLimit]);

  // Memoized video play handlers to prevent re-creation
  const handleVideoPlay = useCallback(() => {
    const maxFps = getCurrentFpsLimit();
    detectVideo(
      videoRef.current,
      model,
      canvasRef.current,
      detectionActiveRef,
      null,
      alertFunctions,
      sensitivity,
      maxFps,
      voiceModes,
      getClassIdFromName
    );
  }, [model, alertFunctions, sensitivity, voiceModes, getClassIdFromName, getCurrentFpsLimit]);

  const handleCameraPlay = useCallback(() => {
    const maxFps = getCurrentFpsLimit();
    detectVideo(
      cameraRef.current,
      model, 
      canvasRef.current,
      detectionActiveRef,
      null,
      alertFunctions,
      sensitivity,
      maxFps,
      voiceModes,
      getClassIdFromName
    );
  }, [model, alertFunctions, sensitivity, voiceModes, getClassIdFromName, getCurrentFpsLimit]);

  const handleImageLoad = useCallback(() => {
    detect(imageRef.current, model, canvasRef.current, () => {}, alertFunctions, sensitivity, voiceModes, getClassIdFromName);
  }, [model, alertFunctions, sensitivity, voiceModes, getClassIdFromName]);

  // Memoized video styles to prevent re-creation
  const videoStyles = useMemo(() => ({
    width: "100%",
    height: "auto",
    objectFit: "cover",
    pointerEvents: "none",
  }), []);

  // Memoized canvas styles to prevent re-creation
  const canvasStyles = useMemo(() => ({
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    pointerEvents: "none",
  }), []);

  useEffect(() => {
    console.log(loading.loading);
  }, [loading.loading]);

  // Restart detection when model changes (due to runtime switch or model change)
  useEffect(() => {
    if (model.net && !loading.loading) {
      // Small delay to ensure model is fully loaded and ready
      setTimeout(restartActiveDetection, 100);
    }
  }, [model.net, runtime, loading.loading, restartActiveDetection]);

  return (
    <div className="h-full px-[10px] relative flex flex-col justify-center items-center">
      {loading.loading ? (
        <AuroraBackground>
          <div className="flex items-center justify-center h-full">
            <div className="flex items-center justify-center w-screen h-screen">
              <BikeAnimation />
            </div>
          </div>
        </AuroraBackground>
      ) : (
        <>
          <div className="flex flex-col items-center gap-6 my-8">
            <div className="flex flex-col items-center gap-3">
            <p className="text-xl">Select Model:</p>
            <SelectModel model={model} setModelName={setModelName} />
            </div>
            <RuntimeSelector />
          </div>
          <div className="content">
            {/* Upload Image Canvas */}
            <img
              src="#"
              ref={imageRef}
              onLoad={handleImageLoad}
            />
            {/* Upload Video Canvas */}
            <video
              autoPlay
              muted
              playsInline
              webkit-playsinline="true"
              style={videoStyles}
              ref={videoRef}
              onPlay={handleVideoPlay}
            />
            {/* Camera Canvas */}
            <video
              autoPlay
              muted
              playsInline
              webkit-playsinline="true"
              style={videoStyles}
              ref={cameraRef}
              onPlay={handleCameraPlay}
            />
            <canvas
              ref={canvasRef}
              width={model.inputShape[1]}
              height={model.inputShape[2]}
              style={canvasStyles}
            />
          </div>

          <div className="mt-10">
            <ButtonHandler
              imageRef={imageRef}
              videoRef={videoRef}
              cameraRef={cameraRef}
              model={model}
              canvasRef={canvasRef}
            />
          </div>

          <div className="mt-20">
            <Button
              className="p-5 text-xl bg-blue-500 border-blue-400"
              onClick={() => navigate("/examples")}
            >
              Some Examples!
            </Button>
          </div>
        </>
      )}
    </div>
  );
};

export default React.memo(Home);
