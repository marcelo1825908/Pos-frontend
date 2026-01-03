import { useNavigate } from "react-router-dom";
import { KioskLayout, KioskCard } from "../../components/mosque";
import { getImagePath } from "../../utils/imagePath";

const SadakaSelectionPage = () => {
  const navigate = useNavigate();

  return (
    <KioskLayout>
      {/* TERUG */}
      <div className="mb-6">
        <button
          onClick={() => navigate("/mosque")}
          className="p-3 bg-rose-500 hover:bg-rose-600 rounded-xl transition-colors duration-200 flex items-center justify-center shadow-md hover:shadow-lg"
          title="Go Back"
        >
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
        </button>
      </div>

      <div className="flex justify-center gap-6">
        <KioskCard
          icon={getImagePath("/icon kiosk/leden.png")}
          subtitle="By name"
          onClick={() => {
            localStorage.setItem("sadakaType", "named");
            // Store the previous route for member-selection page
            localStorage.setItem('memberSelectionPreviousRoute', '/mosque/sadaka-selection');
            navigate("/mosque/member-selection");
          }}
        />

        <KioskCard
          icon={getImagePath("/icon kiosk/anoniem.png")}
          subtitle="Anonymous"
          onClick={() => {
            localStorage.setItem("sadakaType", "anonymous");
            navigate("/mosque/sadaka-goal");
          }}
        />
      </div>
    </KioskLayout>
  );
};

export default SadakaSelectionPage;
