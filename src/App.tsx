import Seo from '@/components/Seo';
import NotFound from '@/pages/NotFound';
import MemberProvider from '@/components/member/MemberProvider';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from '@/i18n/LanguageContext';
import { ContentProvider } from '@/components/content/ContentProvider';
import { AuthProvider } from '@/auth/AuthContext';
import RequireAuth from '@/auth/RequireAuth';
import ResumeDonation from '@/components/campaigns/ResumeDonation';

// Site public
import Header from '@/components/giniya/Header';
import AboutUs from '@/components/giniya/AboutUs';
import Campaigns from '@/components/giniya/Campaigns';
import ImpactStatistics from '@/components/giniya/ImpactStatistics';
import Testimonials from '@/components/giniya/Testimonials';
import Joinus from '@/components/giniya/Joinus';
import Donation from '@/components/giniya/Donation';
import CTA from '@/components/giniya/CTA';
import Footer from '@/components/giniya/Footer';

// Pages
import Login from '@/pages/Login';
import CampaignsPage from '@/pages/CampaignsPage';
import ProjectsPage from '@/pages/ProjectsPage';
import ProjectApplicationPreviewPage from '@/pages/ProjectApplicationPreviewPage';
import AllCampaignsPage from '@/pages/AllCampaignsPage';

// Espaces
import SpaceLayout from '@/pages/SpaceLayout';
import AdminSpace from '@/pages/spaces/AdminSpace';
import ParticipantSpace from '@/pages/spaces/ParticipantSpace';
import DonateurSpace from '@/pages/spaces/DonateurSpace';
import CommercialSpace from '@/pages/spaces/CommercialSpace';

function PublicSite() {
  return (
    <main className="bg-[#F9F4EC]">
      {/* Conteneur de hauteur identique au Header : le Header est sticky,
          il reste épinglé seulement pendant sa propre section (le hero)
          puis se décolle. Sans ce wrapper, le sticky s'étendrait sur
          toutes les sections jusqu'au footer. */}
      <div className="h-auto md:h-screen md:min-h-[760px]">
        <Header />
      </div>
      <AboutUs />
      <Campaigns />
      <ImpactStatistics />
      <Testimonials />
      <Joinus />
      <Donation />
      <CTA />
      <Footer />
    </main>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <MemberProvider>
          <ContentProvider>
            <BrowserRouter>
              <Seo />
              <ResumeDonation />
              <Routes>
                <Route path="/" element={<PublicSite />} />
                <Route path="/campagnes" element={<CampaignsPage />} />
                <Route path="/projets" element={<ProjectsPage />} />
                <Route
                  path="/projet"
                  element={<Navigate to="/projets" replace />}
                />
                <Route
                  path="/tous-les-campagnes"
                  element={<AllCampaignsPage />}
                />
                <Route path="/connexion" element={<Login />} />
                <Route
                  path="/admin"
                  element={
                    <RequireAuth space="admin">
                      <AdminSpace />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/participant/candidatures/:applicationId"
                  element={
                    <RequireAuth space="participant">
                      <ProjectApplicationPreviewPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/participant"
                  element={
                    <RequireAuth space="participant">
                      <SpaceLayout space="participant">
                        <ParticipantSpace />
                      </SpaceLayout>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/donateur"
                  element={
                    <RequireAuth space="donateur">
                      <SpaceLayout space="donateur">
                        <DonateurSpace />
                      </SpaceLayout>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/commercial"
                  element={
                    <RequireAuth space="commercial">
                      <SpaceLayout space="commercial">
                        <CommercialSpace />
                      </SpaceLayout>
                    </RequireAuth>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </ContentProvider>
        </MemberProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
