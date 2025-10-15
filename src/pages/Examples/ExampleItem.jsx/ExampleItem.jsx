import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Switch } from "@/components/ui/switch";
import { detectVideo } from "@/utils/detect";
import { Button } from "@/components/ui/button";
import { useAlerts } from "@/hooks/useAlerts.js";

const ExampleItem = React.memo(({ id, activeExampleId, setActiveExampleId, name, model, videoSrc }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [modelWorking, setModelWorking] = useState(false);
  const activeDetectionRef = useRef(false);
  const [performanceData, setPerformanceData] = useState({
    fps: 0,
    frame_runtime: 0,
    global_frame_runtime: 0,
  });

  // Get alert functions from context
  const {
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    sensitivity,
    voiceModes,
    getClassIdFromName
  } = useAlerts();

  // Memoized alert functions object - Create alert functions object to pass to detect functions
  const alertFunctions = useMemo(() => ({
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove
  }), [isUserEnabledForBox, isUserEnabledForFocus, isUserEnabledForVoice, isUserEnabledForRoi, getUserOnMove]);

  // Memoized switch change handler
  const handleSwitchChange = useCallback((checked) => {
    if (checked) {
      // Activate this example and deactivate others
      setActiveExampleId(id);
      setModelWorking(true);
    } else {
      // Deactivate this example
      setActiveExampleId(null);
      setModelWorking(false);
    }
  }, [id, setActiveExampleId]);

  // Memoized video click handler
  const handleVideoClick = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.play();
    }
  }, []);

  // Memoized video ended handler
  const handleVideoEnded = useCallback(() => {
    setModelWorking(false);
    if (activeExampleId === id) {
      setActiveExampleId(null);
    }
  }, [activeExampleId, id, setActiveExampleId]);

  // Memoized video styles
  const videoStyles = useMemo(() => ({
    width: "100%",
    height: "auto",
    objectFit: "cover",
    borderRadius: "8px",
  }), []);

  // Memoized canvas styles
  const canvasStyles = useMemo(() => ({
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    borderRadius: "8px",
  }), []);

  // Start detection if this example is active
  useEffect(() => {
    activeDetectionRef.current = modelWorking;
    if (modelWorking && videoRef.current) {
      videoRef.current.play();
      detectVideo(
        videoRef.current,
        model,
        canvasRef.current,
        activeDetectionRef,
        setPerformanceData,
        alertFunctions,
        sensitivity,
        null, // maxFps
        voiceModes,
        getClassIdFromName
      );
    }
  }, [modelWorking, model, alertFunctions, sensitivity, voiceModes, getClassIdFromName]);

  // If another example becomes active, this one turns off
  useEffect(() => {
    if (activeExampleId !== id && modelWorking) {
      setModelWorking(false);
    }
  }, [activeExampleId, id, modelWorking]);

  return (
    <>
      <div className="flex items-center justify-between p-2">
        <div className="text-xl">{name}</div>
        <Switch
          id="default"
          checked={modelWorking}
          onCheckedChange={handleSwitchChange}
        />
      </div>
      <div className="relative mb-12">
        <div>
          <video
            muted
            playsInline
            webkit-playsinline="true"
            style={videoStyles}
            ref={videoRef}
            src={videoSrc + '#t=0.0001'}
            onClick={handleVideoClick}
            onEnded={handleVideoEnded}
          />
          <canvas
            ref={canvasRef}
            width={model.inputShape[1]}
            height={model.inputShape[2]}
            style={canvasStyles}
          />
        </div>
      </div>

      <div className="mt-10 p-3 bg-slate-100 dark:bg-slate-800 rounded-lg">
        <div className="text-lg font-semibold mb-2">Performance Data:</div>
        <div className="space-y-1 text-sm">
          <div>FPS: {performanceData.fps}</div>
          <div>Frame Runtime: {performanceData.frame_runtime}ms</div>
          <div>Global Frame Runtime: {performanceData.global_frame_runtime}ms</div>
        </div>
      </div>
    </>
  );
});

ExampleItem.displayName = 'ExampleItem';

export default ExampleItem;
