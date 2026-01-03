import { useNavigate } from "react-router-dom";
import { KioskLayout, KioskCard } from "../../components/mosque";
import { getImagePath } from "../../utils/imagePath";

const SadakaGoalPage = () => {
  const navigate = useNavigate();

  const goals = [
    {
      id: "mosque",
      en: "Mosque",
      icon: getImagePath("/icon kiosk/mosque.png"),
    },
    {
      id: "mortuary",
      en: "Mortuary",
      icon: getImagePath("/icon kiosk/mortuarium.png"),
    },
    {
      id: "renovation",
      en: "Renovation",
      icon: getImagePath("/icon kiosk/renovation.png"),
    },
  ];

  return (
    <KioskLayout>
      {/* TERUG */}
      <div className="mb-6">
        <button
          onClick={() => navigate("/mosque/sadaka-selection")}
          className="p-3 bg-rose-500 hover:bg-rose-600 rounded-xl transition-colors duration-200 flex items-center justify-center shadow-md hover:shadow-lg"
          title="Go Back"
        >
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
        </button>
      </div>

      <div className="flex justify-center gap-6">
        {goals.map((g) => (
          <KioskCard
            key={g.id}
            icon={g.icon}
            subtitleNl={g.nl}
            subtitle={g.en}
            subtitleAr={g.ar}
            onClick={() => {
              localStorage.setItem("sadakaGoal", JSON.stringify(g));
              // Store the previous route for amount-entry page
              localStorage.setItem('amountEntryPreviousRoute', '/mosque/sadaka-goal');
              navigate("/mosque/amount-entry");
            }}
          />
        ))}
      </div>
    </KioskLayout>
  );
};

export default SadakaGoalPage;
