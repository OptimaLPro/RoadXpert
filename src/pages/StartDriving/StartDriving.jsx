import { AuroraBackground } from "@/components/ui/aurora-background";
import { Link } from "react-router";
import { motion } from "framer-motion";

const StartDriving = () => {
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
              delay={0.3}
            >
              <span className="text-4xl font-bold text-white drop-shadow-lg">
                RoadXpert
              </span>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="flex items-center justify-center mb-8"
              delay={0.6}
            >
              <span className="text-4xl text-white drop-shadow-lg">
                Your Second A-Eye.
              </span>
            </motion.div>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: 0.6,
              ease: "easeOut",
              delay: 0.9,
            }}
          >
            <Link to="/camera" className="">
              <div className="relative inline-flex h-24 overflow-hidden rounded-full p-[2px] focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 focus:ring-offset-slate-50 border-0 hover:border-0 hover:scale-105 transition-transform duration-300">
                <span
                  className="absolute inset-[-1000%] animate-[spin_2s_linear_infinite] bg-[conic-gradient(from_90deg_at_50%_50%,red,orange,yellow,green,blue,indigo,violet,red)] blur-md brightness-150"
                  style={{
                    boxShadow:
                      "0 0 10px red, 0 0 20px orange, 0 0 30px yellow, 0 0 40px green, 0 0 50px blue, 0 0 60px indigo, 0 0 70px violet",
                  }}
                />
                <span className="inline-flex items-center justify-center w-full h-full px-6 py-2 text-4xl font-medium text-white bg-[#13131360] rounded-full cursor-pointer backdrop-blur-3xl">
                  Start Driving
                </span>
              </div>
            </Link>
          </motion.div>
        </div>
      </AuroraBackground>
    </div>
  );
};

export default StartDriving;
