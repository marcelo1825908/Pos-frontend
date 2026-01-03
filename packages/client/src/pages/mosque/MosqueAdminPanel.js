import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MemberManager from '../../components/mosque/MemberManager';
import PaymentManager from '../../components/mosque/PaymentManager';
import SettingsManager from '../../components/mosque/SettingsManager';
import Dashboard from '../../components/mosque/Dashboard';

// SVG Icon Components
const ChartBarIcon = ({ className = "w-6 h-6" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
);

const UsersIcon = ({ className = "w-6 h-6" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
);

const CreditCardIcon = ({ className = "w-6 h-6" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
  </svg>
);

const CogIcon = ({ className = "w-6 h-6" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const MosqueAdminPanel = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('dashboard');

    const handleGoBack = () => {
        navigate('/mosque');
    };

    return (
        <div className="min-h-screen bg-pos-bg-primary flex flex-col py-8">
            {/* Header */}
            <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl mb-8">
                <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">Mosque Admin Panel</h1>
                    <div className="flex items-center gap-4 sm:gap-6">
                        <button
                            onClick={handleGoBack}
                            className="p-2 bg-rose-500 hover:bg-rose-600 rounded-xl transition-colors duration-200 flex items-center justify-center shadow-md hover:shadow-lg"
                            title="Go Back"
                        >
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                            </svg>
                        </button>
                    </div>
                    </div>

                    {/* Tabs */}
                    <div className="flex flex-wrap gap-2 sm:gap-3 mt-4 sm:mt-6">
                        <button
                            className={`px-3 py-2 sm:px-6 sm:py-3 rounded-xl font-bold text-xl sm:text-xl transition-colors flex items-center gap-2 sm:gap-2 ${activeTab === 'dashboard'
                                ? 'bg-pos-bg-primary text-pos-text-primary'
                                : 'bg-pos-interactive-primary text-pos-text-primary hover:bg-pos-interactive-hover'
                                }`}
                            onClick={() => setActiveTab('dashboard')}
                        >
                            <ChartBarIcon className="text-xl sm:text-2xl" />
                            Dashboard
                        </button>
                        <button
                            className={`px-3 py-2 sm:px-6 sm:py-3 rounded-xl font-bold text-xl sm:text-xl transition-colors flex items-center gap-2 sm:gap-2 ${activeTab === 'members'
                                ? 'bg-pos-bg-primary text-pos-text-primary'
                                : 'bg-pos-interactive-primary text-pos-text-primary hover:bg-pos-interactive-hover'
                                }`}
                            onClick={() => setActiveTab('members')}
                        >
                            <UsersIcon className="text-xl sm:text-2xl" />
                            Members
                        </button>
                        <button
                            className={`px-3 py-2 sm:px-6 sm:py-3 rounded-xl font-bold text-xl sm:text-xl transition-colors flex items-center gap-2 sm:gap-2 ${activeTab === 'payments'
                                ? 'bg-pos-bg-primary text-pos-text-primary'
                                : 'bg-pos-interactive-primary text-pos-text-primary hover:bg-pos-interactive-hover'
                                }`}
                            onClick={() => setActiveTab('payments')}
                        >
                            <CreditCardIcon className="text-xl sm:text-2xl" />
                            Payments
                        </button>
                        <button
                            className={`px-3 py-2 sm:px-6 sm:py-3 rounded-xl font-bold text-xl sm:text-xl transition-colors flex items-center gap-2 sm:gap-2 ${activeTab === 'settings'
                                ? 'bg-pos-bg-primary text-pos-text-primary'
                                : 'bg-pos-interactive-primary text-pos-text-primary hover:bg-pos-interactive-hover'
                                }`}
                            onClick={() => setActiveTab('settings')}
                        >
                            <CogIcon className="text-xl sm:text-2xl" />
                            Settings
                        </button>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden">
                <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl">
                    <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
                        <div className="h-full overflow-y-auto scrollbar-custom">
                            {activeTab === 'dashboard' && <Dashboard />}
                            {activeTab === 'members' && <MemberManager />}
                            {activeTab === 'payments' && <PaymentManager />}
                            {activeTab === 'settings' && <SettingsManager />}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MosqueAdminPanel;

