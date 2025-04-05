import React, { useRef, useEffect } from "react";
import ButtonHandler from "@/components/ui/btn-handler";
import { Button } from "@/components/ui/button";
import { SelectModel } from "@/components/ui/combobox";
import Loader from "@/components/ui/Loader/loader";
import { detect, detectVideo } from "@/utils/detect";
import useLoadModel from "@/hooks/useLoadModel";
import { useNavigate } from "react-router";
import { useMotionDetection } from "@/hooks/useMotionDetection";
import MotionDebug from "@/components/MotionDebug"; // ✅ חדש

const Home = () => {
  const { model, loading, setModelName } = useLoadModel("yolov11n");
  const navigate = useNavigate();

  // references
  const imageRef = useRef(null);
  const videoRef = useRef(null);
  const cameraRef = useRef(null);
  const canvasRef = useRef(null);
  const detectionActiveRef = useRef(true);

  // תנועה - חיישנים או GPS
  const isMoving = useMotionDetection();

  useEffect(() => {
    console.log("🚦 isMoving changed:", isMoving);
    detectionActiveRef.current = isMoving;
  }, [isMoving]);

  if (loading.loading)
    return (
      <Loader>
        Loading model... {(loading.progress * 100).toFixed(2)}%
      </Loader>
    );

  return (
    <div className="h-full px-[10px] relative flex flex-col justify-center items-center">
      {/* תצוגת מצב תנועה */}
      <div
        className={`fixed top-4 right-4 z-50 px-4 py-2 rounded-xl text-sm font-medium shadow-lg transition-all duration-300 ${
          isMoving ? "bg-green-600 text-white" : "bg-red-600 text-white"
        }`}
      >
        {isMoving ? "בתנועה" : "עצירה"}
      </div>

      {/* ✅ DEBUG */}
      <MotionDebug threshold={0.1} />

      <div className="flex flex-col items-center gap-3 my-8">
        <p className="text-xl">Select Model:</p>
        <SelectModel model={model} setModelName={setModelName} />
      </div>

      <div className="content">
        <img
          src="#"
          ref={imageRef}
          onLoad={() => detect(imageRef.current, model, canvasRef.current)}
        />
        <video
          autoPlay
          muted
          playsInline
          webkit-playsinline="true"
          style={{
            width: "100%",
            height: "auto",
            objectFit: "cover",
            pointerEvents: "none",
          }}
          ref={videoRef}
          onPlay={() =>
            detectVideo(
              videoRef.current,
              model,
              canvasRef.current,
              detectionActiveRef
            )
          }
        />
        <video
          autoPlay
          muted
          playsInline
          webkit-playsinline="true"
          style={{
            width: "100%",
            height: "auto",
            objectFit: "cover",
            pointerEvents: "none",
          }}
          ref={cameraRef}
          onPlay={() =>
            detectVideo(
              cameraRef.current,
              model,
              canvasRef.current,
              detectionActiveRef
            )
          }
        />
        <canvas
          ref={canvasRef}
          width={model.inputShape[1]}
          height={model.inputShape[2]}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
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
    </div>
  );
};

export default Home;
