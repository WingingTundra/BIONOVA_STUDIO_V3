import { ClinicalLibrary } from '@/components/ClinicalLibrary'
const LearningHub=lazy(()=>import('@/pages/LearningHub'))
const TimedExam=lazy(()=>import('@/pages/TimedExam'))
const Operations=lazy(()=>import('@/pages/Operations'))
const Attendance=lazy(()=>import('@/pages/Attendance'))
const PasswordRecovery=lazy(()=>import('@/pages/PasswordRecovery'))
import { lazy, Suspense } from 'react'
const EducationalShop = lazy(() => import('@/pages/EducationalShop'))
const Account = lazy(() => import('@/pages/Account'))
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import Home from '@/pages/Home'
const VerifyCertificate = lazy(() => import('@/pages/VerifyCertificate'))
const TermsPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.TermsPage })))
const PrivacyPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.PrivacyPage })))
const FaqPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.FaqPage })))
const ForbiddenPage = lazy(() => import('@/pages/ErrorPages').then((m) => ({ default: m.ForbiddenPage })))
const ServerErrorPage = lazy(() => import('@/pages/ErrorPages').then((m) => ({ default: m.ServerErrorPage })))
const ServiceUnavailablePage = lazy(() => import('@/pages/ErrorPages').then((m) => ({ default: m.ServiceUnavailablePage })))
const Research = lazy(() => import('@/pages/Research'))
const ResearchArticle = lazy(() => import('@/pages/ResearchArticle'))
const Podcasts = lazy(() => import('@/pages/Podcasts'))
const Courses = lazy(() => import('@/pages/Courses'))
const EventDetail = lazy(() => import('@/pages/EventDetail'))
const NovaNotes = lazy(() => import('@/pages/NovaNotes'))
const Training = lazy(() => import('@/pages/Training'))
const About = lazy(() => import('@/pages/About'))
const Archives = lazy(() => import('@/pages/Archives'))
const Contact = lazy(() => import('@/pages/Contact'))
const NotFound = lazy(() => import('@/pages/NotFound'))
const Auth = lazy(() => import('@/pages/Auth'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { CartProvider } from '@/context/CartContext'
import { AdminPresenceProvider } from '@/context/AdminPresenceContext'
import { ContentProvider } from '@/context/ContentContext'
import { SiteContentProvider } from '@/context/SiteContentContext'
import { RouteSeo } from '@/components/RouteSeo'
import { ConfirmDialogHost } from '@/components/ui/ConfirmDialog'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { BionovaLoader } from '@/components/BionovaLoader'
const Admin = lazy(() => import('@/pages/Admin'))
const AdminQuestions = lazy(() => import('@/pages/AdminQuestions'))
const AdminChatPage = lazy(() => import('@/pages/AdminChatPage'))
const Departments = lazy(() => import('@/pages/Departments'))
const DepartmentResourceDetail = lazy(() => import('@/pages/DepartmentResourceDetail'))
const DepartmentQuestions = lazy(() => import('@/pages/DepartmentQuestions'))
const DepartmentExams = lazy(() => import('@/pages/DepartmentExams'))
const PatientEducation = lazy(() => import('@/pages/PatientEducation'))
const PatientResourceDetail = lazy(() => import('@/pages/PatientResourceDetail'))
const ResearchEducation = lazy(() => import('@/pages/ResearchEducation'))
const QuestionSubscriptions = lazy(() => import('@/pages/QuestionSubscriptions'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const GatewaySandboxPage = lazy(() => import('@/pages/PaymentGatewayPages').then((m) => ({ default: m.GatewaySandboxPage })))
const GatewayCallbackPage = lazy(() => import('@/pages/PaymentGatewayPages').then((m) => ({ default: m.GatewayCallbackPage })))
const ServiceOrder = lazy(() => import('@/pages/ServiceOrder'))
const ServicesCenter = lazy(() => import('@/pages/ServicesCenter'))
const ServiceDetail = lazy(() => import('@/pages/ServiceDetail'))
const ServiceRequestWizard = lazy(() => import('@/pages/ServiceRequestWizard'))
const ServiceRequestTracker = lazy(() => import('@/pages/ServiceRequestTracker'))

function SuperAdminPanel(){const {user,authReady}=useAuth();if(!authReady&&!user)return <BionovaLoader/>;if(!user)return <Navigate to="/login" replace/>;return user.role==='superadmin'?<Admin/>:<ForbiddenPage/>}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
        <ContentProvider>
          <SiteContentProvider>
            <BrowserRouter>
              <AdminPresenceProvider>
              <RouteSeo />
              <ConfirmDialogHost />
              <Suspense fallback={<BionovaLoader />}>
              <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="admin/operations" element={<Operations/>}/><Route path="attendance" element={<Attendance/>}/><Route path="attendance/:token" element={<Attendance/>}/><Route path="forgot-password" element={<PasswordRecovery/>}/><Route path="account" element={<Account/>}/>

                {/* Branch A: Patient & Family Education */}
                <Route path="patient-education" element={<PatientEducation />} />
                <Route path="patient-education/:resourceId" element={<PatientResourceDetail />} />

                {/* Branch B: Healthcare Professional Education */}
                <Route path="departments/shop" element={<EducationalShop/>}/>
                <Route path="departments" element={<Departments />} />
                <Route path="departments/encyclopedia" element={<ClinicalLibrary />} />
                <Route path="departments/questions" element={<DepartmentQuestions />} />
                <Route path="departments/subscriptions" element={<QuestionSubscriptions />} />
                <Route path="departments/timed-exam" element={<TimedExam/>}/><Route path="departments/exams" element={<LearningHub />} /><Route path="departments/learn" element={<LearningHub />} /><Route path="departments/atlas" element={<DepartmentExams />} />
                <Route path="departments/:slug/exams/:examId" element={<DepartmentQuestions />} />
                <Route path="departments/:slug/questions" element={<DepartmentQuestions />} />
                <Route path="departments/:slug/resources/:resourceId" element={<DepartmentResourceDetail />} />
                <Route path="departments/:slug" element={<Departments />} />

                {/* Branch C: Research Education Hub & Core Pillars */}
                <Route path="research-education" element={<ResearchEducation />} />
                <Route path="research" element={<Research />} />
                <Route path="research/:id" element={<ResearchArticle />} />
                <Route path="podcasts" element={<Podcasts />} />
                <Route path="novanotes" element={<NovaNotes />} />
                <Route path="courses" element={<Courses />} />
                <Route path="courses/:courseId" element={<EventDetail />} />
                <Route path="events/:courseId" element={<EventDetail />} />

                {/* Legacy /training redirect to /departments/questions */}
                <Route path="training" element={<Training />} />

                {/* Institutional & Support Pages */}
                <Route path="about" element={<About />} />
                <Route path="archives" element={<Archives />} />
                <Route path="archives/:slug" element={<Archives />} />
                <Route path="contact" element={<Contact />} />
                <Route path="verify-certificate" element={<VerifyCertificate />} />
                <Route path="verify-certificate/:code" element={<VerifyCertificate />} />
                <Route path="terms" element={<TermsPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
                <Route path="faq" element={<FaqPage />} />
                <Route path="login" element={<Auth />} />
                <Route path="register" element={<Auth />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="checkout" element={<Checkout />} />
                <Route path="checkout/sandbox" element={<GatewaySandboxPage />} />
                <Route path="checkout/callback" element={<GatewayCallbackPage />} />
                <Route path="checkout/:courseId" element={<Checkout />} />
                <Route path="service-order" element={<ServiceOrder />} />
                <Route path="service-order/:serviceId" element={<ServiceOrder />} />

                {/* BioNOVA Scientific, Research & Digital Services Center */}
                <Route path="services" element={<ServicesCenter />} />
                <Route path="services/request" element={<ServiceRequestWizard />} />
                <Route path="services/request/:serviceId" element={<ServiceRequestWizard />} />
                <Route path="services/track" element={<ServiceRequestTracker />} />
                <Route path="services/track/:requestId" element={<ServiceRequestTracker />} />
                <Route path="services/:serviceId" element={<ServiceDetail />} />

                {/* Administration Panel */}
                <Route path="superadmin" element={<SuperAdminPanel/>} />
                <Route path="admin" element={<Admin />} />
                <Route path="admin/questions" element={<AdminQuestions />} />
                <Route path="admin/chat" element={<AdminChatPage />} />

                {/* Custom Error Pages & Fallback 404 */}
                <Route path="403" element={<ForbiddenPage />} />
                <Route path="500" element={<ServerErrorPage />} />
                <Route path="503" element={<ServiceUnavailablePage />} />
                <Route path="error" element={<ServerErrorPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
            </Suspense>
            </AdminPresenceProvider>
          </BrowserRouter>
        </SiteContentProvider>
      </ContentProvider>
      </CartProvider>
    </AuthProvider>
    </ErrorBoundary>
  )
}
