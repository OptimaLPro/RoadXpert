import React, { useState } from "react";
import ExampleItem from "./ExampleItem.jsx/ExampleItem";
import RuntimeSelector from "@/components/ui/RuntimeSelector";
import useLoadModel from "@/hooks/useLoadModel";
import Loader from "@/components/ui/Loader/loader";

const Examples = () => {
  const { model, loading } = useLoadModel("roadxpert_x1");
  const [activeExampleId, setActiveExampleId] = useState(null);

  if (!model.net)
    return (
      <Loader>Loading model... {(loading.progress * 100).toFixed(2)}%</Loader>
    );

    const videos = ["1.mp4", "2.mp4", "3.mp4"];
    const videoPath = "/Footage/";
    const names = ["Night Time", "Day Light", "Afternoon"];

  return (
    <div className="max-w-4xl p-6 mx-auto">
      <div className="mb-6 flex justify-center">
        <RuntimeSelector />
      </div>
      {videos.map((video, index) => (
        <ExampleItem
          key={video}
          id={index}
          activeExampleId={activeExampleId}
          setActiveExampleId={setActiveExampleId}
          name={names[index]}
          model={model}
          videoSrc={`${videoPath}${video}`}
        />
      ))}
    </div>
  );
};

export default Examples;
