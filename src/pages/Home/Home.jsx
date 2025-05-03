import React, { useEffect, useRef } from "react";
import ButtonHandler from "@/components/ui/btn-handler";
import { Button } from "@/components/ui/button";
import { SelectModel } from "@/components/ui/combobox";
import { detect, detectVideo } from "@/utils/detect";
import useLoadModel from "@/hooks/useLoadModel";
import { useNavigate } from "react-router";
import WelcomePopup from "@/components/WelcomePopup/WelcomePopup";
import BikeAnimation from "@/components/BikeAnimation/BikeAnimation";
import { AuroraBackground } from "@/components/ui/aurora-background";

const Home = () => {
  const { model, loading, setModelName } = useLoadModel("yolov11n");
  const navigate = useNavigate();

  // references
  const imageRef = useRef(null);
  const videoRef = useRef(null);
  const cameraRef = useRef(null);
  const canvasRef = useRef(null);
  // ref לשליטה בלולאת הזיהוי – כאן אנחנו מניחים שהזיהוי תמיד פעיל
  const detectionActiveRef = useRef(true);

  useEffect(() => {
    console.log(loading.loading);
  }, [loading.loading]);

  return (
    <div className="h-full px-[10px] relative flex flex-col justify-center items-center">
      <WelcomePopup />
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
          <div className="flex flex-col items-center gap-3 my-8">
            <p className="text-xl">Select Model:</p>
            <SelectModel model={model} setModelName={setModelName} />
          </div>
          <div className="content">
            {/* Upload Image Canvas */}
            <img
              src="#"
              ref={imageRef}
              onLoad={() => detect(imageRef.current, model, canvasRef.current)}
            />
            {/* Upload Video Canvas */}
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
            {/* Camera Canvas */}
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
        </>
      )}
    </div>
  );
};

export default Home;
