import AlertManagement from "./AlertManagement";
import SettingsHeader from "./SettingsHeader";

const Settings = () => {
  return (
    <>
      <div 
        className="h-screen overflow-y-auto browser-transparent minimal-ui safari-transparent-statusbar" 
        style={{ 
          background: 'none',
          backgroundColor: 'transparent'
        }}
      >
        <SettingsHeader />
        <div className="p-4 sm:p-6 mx-auto space-y-6 max-w-7xl">
          <AlertManagement />
        </div>
      </div>
    </>
  );
};

export default Settings;
