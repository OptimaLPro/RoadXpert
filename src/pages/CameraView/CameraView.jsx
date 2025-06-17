import BikeAnimation from "@/components/BikeAnimation/BikeAnimation";
import { AuroraBackground } from "@/components/ui/aurora-background";
import WebcamDialog from "@/components/WebcamDialog/WebcamDialog";
import { useAlerts } from "@/hooks/useAlerts.js";
import useLoadModel from "@/hooks/useLoadModel";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";

const CameraView = () => {
  const { model, loading } = useLoadModel("roadxpert_x1");
  const navigate = useNavigate();

  // Get alert functions from context
  const {
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    sensitivity,
    roiVisibility
  } = useAlerts();

  // Create alert functions object to pass to detect functions
  const alertFunctions = {
    isUserEnabledForBox,
    isUserEnabledForFocus,
    isUserEnabledForVoice,
    isUserEnabledForRoi,
    getUserOnMove,
    roiVisibility
  };

  // references
  const cameraRef = useRef(null);
  const canvasRef = useRef(null);
  // ref לשליטה בלולאת הזיהוי – כאן אנחנו מניחים שהזיהוי תמיד פעיל
  const detectionActiveRef = useRef(true);

  return (
    <div className="h-screen relative flex flex-col justify-center items-center">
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
          {/* Deep Dark Background with Gradient + Noise */}
          <div className="fixed inset-0 bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950">
            {/* Noise overlay for texture */}
            <div className="absolute inset-0 pointer-events-none bg-noise opacity-5 mix-blend-soft-light"></div>
            
            {/* Optional: Subtle animated blobs for more dynamic feel */}
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-900/10 rounded-full blur-3xl animate-pulse"></div>
            <div className="absolute bottom-1/3 right-1/4 w-80 h-80 bg-purple-900/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
          </div>

          <WebcamDialog
            cameraRef={cameraRef}
            model={model}
            canvasRef={canvasRef}
          />
        </>
      )}
    </div>
  );
};

export default CameraView;
