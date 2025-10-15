import React from "react";
import { Route, Routes } from "react-router";
import Home from "@/pages/Home/Home";
import Examples from "@/pages/Examples/Examples";
import StartDriving from "@/pages/StartDriving/StartDriving";
import CameraView from "@/pages/CameraView/CameraView";
import Settings from "@/pages/Settings/Settings";
import AlertManagement from "@/pages/Settings/AlertManagement";

const Router = () => {
  return (
    <Routes>
      <Route path="/" element={<StartDriving />} />
      <Route path="/home" element={<Home />} />
      <Route path="/examples" element={<Examples />} />
      <Route path="/camera" element={<CameraView />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/alert-management" element={<AlertManagement />} />
      {/* <Route path="*" element={<NotFound />} /> */}
    </Routes>
  );
};

export default Router;
