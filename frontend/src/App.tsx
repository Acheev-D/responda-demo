import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { AuthProvider } from '@/features/auth/AuthContext'
import LandingPage from '@/app/landing/LandingPage'
import AuthPage from '@/app/auth/AuthPage'
import AboutPage from '@/app/about/AboutPage'
import ArchitecturePage from '@/app/architecture/ArchitecturePage'
import AppShell from '@/app/shell/AppShell'
import PatientDashboard from '@/features/respiratory/PatientDashboard'
import SymptomStepper from '@/features/respiratory/SymptomStepper'
import EmergencyView from '@/features/respiratory/EmergencyView'
import ClinicianOverview from '@/features/clinician/ClinicianOverview'
import ClinicianQueue from '@/features/clinician/ClinicianQueue'
import ClinicianCaseDetail from '@/features/clinician/ClinicianCaseDetail'
import ClinicianReviewsPage from '@/features/clinician/ClinicianReviewsPage'
import ClinicianActivityPage from '@/features/clinician/ClinicianActivityPage'
import PatientProfilePage from '@/features/respiratory/PatientProfilePage'
import ReferralsPage from '@/features/referrals/ReferralsPage'
import HealthJourneyPage from '@/features/health-journey/HealthJourneyPage'
import MindSpacePage from '@/features/mindspace/MindSpacePage'
import { LanguageProvider } from '@/lib/i18n'
import { OfflineProvider } from '@/lib/communitySync'
import AshaDashboard from '@/features/asha/AshaDashboard'
import AshaAssessmentPage from '@/features/asha/AshaAssessmentPage'
import AshaSyncPage from '@/features/asha/AshaSyncPage'
import AshaReferralsPage from '@/features/asha/AshaReferralsPage'
import AshaFacilitiesPage from '@/features/asha/AshaFacilitiesPage'
import SmartSymptomAssistant from '@/features/patient/SmartSymptomAssistant'
import HealthRecordsPage from '@/features/patient/HealthRecordsPage'
import AppointmentsPage from '@/features/patient/AppointmentsPage'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <OfflineProvider>
          <BrowserRouter>
            <AuthProvider>
          <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<AuthPage initialMode="login" />} />
            <Route path="/register" element={<AuthPage initialMode="register" />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/architecture" element={<ArchitecturePage />} />

            {/* Patient Routes */}
            <Route
              path="/patient/overview"
              element={
                <AppShell role="patient">
                  <PatientDashboard />
                </AppShell>
              }
            />
            <Route
              path="/patient/respiratory"
              element={
                <AppShell role="patient">
                  <SymptomStepper />
                </AppShell>
              }
            />
            <Route
              path="/patient/assistant"
              element={
                <AppShell role="patient">
                  <SmartSymptomAssistant />
                </AppShell>
              }
            />
            <Route
              path="/patient/records"
              element={
                <AppShell role="patient">
                  <HealthRecordsPage />
                </AppShell>
              }
            />
            <Route
              path="/patient/appointments"
              element={
                <AppShell role="patient">
                  <AppointmentsPage />
                </AppShell>
              }
            />
            <Route
              path="/patient/referrals"
              element={
                <AppShell role="patient">
                  <ReferralsPage role="patient" />
                </AppShell>
              }
            />
            <Route
              path="/patient/journey"
              element={
                <AppShell role="patient">
                  <HealthJourneyPage />
                </AppShell>
              }
            />
            <Route
              path="/patient/mindspace"
              element={
                <AppShell role="patient">
                  <MindSpacePage />
                </AppShell>
              }
            />
            <Route
              path="/patient/profile"
              element={
                <AppShell role="patient">
                  <PatientProfilePage />
                </AppShell>
              }
            />
            {/* Static Emergency Guidance — independent of login, backend or AI */}
            <Route path="/emergency" element={<EmergencyView onDismiss={() => window.history.back()} />} />
            <Route path="/patient/emergency" element={<EmergencyView onDismiss={() => window.history.back()} />} />

            {/* Clinician Routes */}
            <Route
              path="/doctor/overview"
              element={
                <AppShell role="clinician">
                  <ClinicianOverview />
                </AppShell>
              }
            />
            <Route
              path="/doctor/queue"
              element={
                <AppShell role="clinician">
                  <ClinicianQueue />
                </AppShell>
              }
            />
            <Route
              path="/doctor/referrals"
              element={
                <AppShell role="clinician">
                  <ReferralsPage role="clinician" />
                </AppShell>
              }
            />
            <Route
              path="/doctor/cases/:id"
              element={
                <AppShell role="clinician">
                  <ClinicianCaseDetail />
                </AppShell>
              }
            />
            <Route
              path="/doctor/reviews"
              element={
                <AppShell role="clinician">
                  <ClinicianReviewsPage />
                </AppShell>
              }
            />
            <Route
              path="/doctor/activity"
              element={
                <AppShell role="clinician">
                  <ClinicianActivityPage />
                </AppShell>
              }
            />
            <Route
              path="/doctor/*"
              element={
                <AppShell role="clinician">
                  <ClinicianOverview />
                </AppShell>
              }
            />

            {/* ASHA / Community Health Worker Routes */}
            <Route
              path="/asha/overview"
              element={
                <AppShell role="asha">
                  <AshaDashboard />
                </AppShell>
              }
            />
            <Route
              path="/asha/assess"
              element={
                <AppShell role="asha">
                  <AshaAssessmentPage />
                </AppShell>
              }
            />
            <Route
              path="/asha/sync"
              element={
                <AppShell role="asha">
                  <AshaSyncPage />
                </AppShell>
              }
            />
            <Route
              path="/asha/referrals"
              element={
                <AppShell role="asha">
                  <AshaReferralsPage />
                </AppShell>
              }
            />
            <Route
              path="/asha/facilities"
              element={
                <AppShell role="asha">
                  <AshaFacilitiesPage />
                </AppShell>
              }
            />
            <Route
              path="/asha/*"
              element={
                <AppShell role="asha">
                  <AshaDashboard />
                </AppShell>
              }
            />

            {/* Fallback for other patient tabs before Phase 6/7 */}
            <Route
              path="/patient/*"
              element={
                <AppShell role="patient">
                  <PatientDashboard />
                </AppShell>
              }
            />
          </Routes>
        </AnimatePresence>
      </AuthProvider>
    </BrowserRouter>
        </OfflineProvider>
      </LanguageProvider>
    </MotionConfig>
  )
}
