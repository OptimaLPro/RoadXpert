import React from "react";
import { Route, Routes } from "react-router";
import StartDriving from "@/pages/StartDriving/StartDriving";
import CameraView from "@/pages/CameraView/CameraView";
import Settings from "@/pages/Settings/Settings";
import AlertManagement from "@/pages/Settings/AlertManagement";

const Router = () => {
  return (
    <Routes>
      <Route path="/" element={<StartDriving />} />
      <Route path="/camera" element={<CameraView />} />
      <Route path="/settings" element={<Settings />} />
      {/* <Route path="*" element={<NotFound />} /> */}
    </Routes>
  );
};

export default Router;
