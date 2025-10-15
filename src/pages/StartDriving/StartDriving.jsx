import { AuroraBackground } from "@/components/ui/aurora-background";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import logo from "@/assets/logo.png";
import { warmupSpeech, warmupAudio } from "@/utils/mediaWarmup";

const StartDriving = () => {
  const navigate = useNavigate();

  const startAndNavigate = async () => {
    await Promise.all([
      warmupSpeech(),                // מחמם TTS (ברירת מחדל speech נשארת)
      warmupAudio("/sounds/DinDin.mp3"), // מחמם נגן אודיו
    ]);
    try {
      const audio = new Audio("/sounds/Cheers.mp3");
      await audio.play().catch(() => {});
    } catch {}
    navigate("/camera");
  };

  return (
    <div className="browser-transparent fullscreen-ready full-viewport-coverage safari-transparent-statusbar">
      <AuroraBackground>
        <div className="flex flex-col gap-20 items-center justify-center h-[100dvh]">
          <div>
            <motion.div
              initial={{ opacity: 0, y: -40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="flex items-center justify-center mb-3"
            >
              <img src={logo} alt="RoadXpert" className="w-auto h-16 drop-shadow-lg" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="flex items-center justify-center mb-8"
            >
              <span
                className="text-4xl text-white drop-shadow-lg"
                style={{ fontFamily: "'Champagne & Limousines', serif" }}
              >
                Your Second A-Eye.
              </span>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: "easeOut", delay: 0.9 }}
          >
            <button
              onClick={startAndNavigate}
              className="relative inline-flex h-24 overflow-hidden rounded-full p-[2px] focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 focus:ring-offset-slate-50 border-0 hover:border-0 hover:scale-105 transition-transform duration-300"
            >
              <span
                className="absolute inset-[-1000%] animate-[spin_2s_linear_infinite] bg-[conic-gradient(from_90deg_at_50%_50%,rgba(255,192,192,0.7),rgba(255,220,192,0.7),rgba(255,255,192,0.7),rgba(192,255,192,0.7),rgba(192,192,255,0.7),rgba(220,192,255,0.7),rgba(255,220,255,0.7),rgba(255,192,192,0.7))] blur-md brightness-130 opacity-100"
                style={{
                  boxShadow:
                    "0 0 4px rgba(255,192,192,0.2), 0 0 8px rgba(255,220,192,0.2), 0 0 12px rgba(255,255,192,0.2), 0 0 16px rgba(192,255,192,0.2), 0 0 20px rgba(192,192,255,0.2), 0 0 24px rgba(220,192,255,0.2), 0 0 28px rgba(255,220,255,0.2)",
                }}
              />
              <span
                className="inline-flex items-center justify-center w-full h-full px-6 py-2 text-4xl font-medium text-white bg-[#13131360] rounded-full cursor-pointer backdrop-blur-3xl"
                style={{ fontFamily: "'Champagne & Limousines', serif", letterSpacing: "0.05em", fontWeight: "bold" }}
              >
                Start Driving
              </span>
            </button>
          </motion.div>
        </div>
      </AuroraBackground>
    </div>
  );
};

export default StartDriving;
