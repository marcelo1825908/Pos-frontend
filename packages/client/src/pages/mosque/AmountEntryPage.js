import { useMemo, useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { KioskNumpad } from "../../components/mosque";

const AmountEntryPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [amount, setAmount] = useState("");

  const paymentTypeStr = localStorage.getItem("mosquePaymentType");
  const sadakaType = localStorage.getItem("sadakaType");

  // Maintain navigation history stack
  useEffect(() => {
    const historyStack = JSON.parse(localStorage.getItem('navigationHistory') || '[]');
    const currentPath = location.pathname;
    
    // Only add to history if it's not already the last item (prevents duplicates)
    if (historyStack.length === 0 || historyStack[historyStack.length - 1] !== currentPath) {
      historyStack.push(currentPath);
      // Keep only last 10 entries to prevent memory issues
      if (historyStack.length > 10) {
        historyStack.shift();
      }
      localStorage.setItem('navigationHistory', JSON.stringify(historyStack));
    }
  }, [location.pathname]);

  const paymentType = useMemo(() => {
    try {
      return paymentTypeStr ? JSON.parse(paymentTypeStr) : null;
    } catch {
      return null;
    }
  }, [paymentTypeStr]);

  // Navigate back using navigation history stack
  const handleGoBack = () => {
    // First, check if we have a stored previous route (most reliable when using replace: true)
    const previousRoute = localStorage.getItem('amountEntryPreviousRoute');
    if (previousRoute) {
      navigate(previousRoute, { replace: true });
      return;
    }
    
    // Fallback: try to use navigation history
    const historyStack = JSON.parse(localStorage.getItem('navigationHistory') || '[]');
    const currentPath = location.pathname;
    
    // Find current path in history and get the previous one
    const currentIndex = historyStack.lastIndexOf(currentPath);
    
    if (currentIndex > 0) {
      // Remove current path and all paths after it from history
      historyStack.splice(currentIndex);
      localStorage.setItem('navigationHistory', JSON.stringify(historyStack));
      
      // Navigate to the previous path
      const previousPath = historyStack[currentIndex - 1];
      navigate(previousPath, { replace: true });
      return;
    }
    
    // Final fallback to default behavior if no history
    const sadakaGoal = localStorage.getItem("sadakaGoal");
      if (sadakaGoal) {
        navigate("/mosque/sadaka-goal", { replace: true });
        return;
      }

      // Otherwise, check payment type
      if (paymentType?.id === "membership") {
        navigate("/mosque/member-selection", { replace: true });
        return;
      }
      if (paymentType?.id === "sadaka") {
        if (sadakaType === "anonymous") {
          navigate("/mosque/sadaka-selection", { replace: true });
        } else {
          navigate("/mosque/member-selection", { replace: true });
        }
        return;
      }
      if (paymentType?.id === "rent") {
        navigate("/mosque/rent-datetime", { replace: true });
        return;
      }
      navigate("/mosque-payment", { replace: true });
  };

  const handleNext = () => {
    const numeric = parseFloat(String(amount).replace(",", "."));
    if (!numeric || numeric <= 0) {
      alert("Please enter a valid amount");
      return;
    }
    localStorage.setItem("paymentAmount", String(numeric));
    navigate("/mosque/payment-method", { replace: true });
  };

  const BigGreenContinueBtn = ({ disabled, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`
        p-3 rounded-xl transition-colors duration-200
        flex items-center justify-center
        shadow-md hover:shadow-lg
        ${
          disabled
            ? "bg-green-900/40 text-white/50 cursor-not-allowed"
            : "bg-green-600 hover:bg-green-700 text-white"
        }
      `}
    >
      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
      </svg>
    </button>
  );

  return (
    <div className="min-h-screen bg-pos-bg-primary py-8">
      <div className="flex flex-col min-h-screen">

        {/* Header */}
        <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl mb-8">
          <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
            <div className="flex items-center justify-between">
              <button
                onClick={handleGoBack}
                className="p-3 bg-rose-500 hover:bg-rose-600 rounded-xl transition-colors duration-200 flex items-center justify-center shadow-md hover:shadow-lg"
                title="Go Back"
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </button>

              <div className="flex-1 text-center">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">
                  Bedrag ingeven
                </h1>
              </div>

              <BigGreenContinueBtn disabled={!amount} onClick={handleNext} />
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden">
          <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
              <div className="h-full flex flex-col">
                <div className="grid grid-cols-2 overflow-hidden">
                  {/* Amount Display */}
                  <div className="mr-5 bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-xl p-6 text-center">
                    <div className="text-xl sm:text-2xl font-semibold text-pos-text-secondary mb-3">
                      Bedrag
                    </div>
                    <div className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-pos-text-primary break-all">
                      {amount || "0"} €
                    </div>
                  </div>

                  {/* Numpad */}
                  <div className="flex">
                    <KioskNumpad
                      value={amount}
                      onChange={setAmount}
                      onClear={() => setAmount("")}
                      onBackspace={() => setAmount((p) => p.slice(0, -1))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AmountEntryPage;
