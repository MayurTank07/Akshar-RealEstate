import { Suspense } from "react";
import { renderToString } from "react-dom/server";
import { Route, Routes, StaticRouter } from "react-router-dom";
import AuthContext from "../src/contexts/AuthContextCore";
import FloatingWhatsAppButton from "../src/components/FloatingWhatsAppButton";
import PropertyDetails from "../src/pages/PropertyDetails";

export function renderProperty(property, facts) {
  return renderToString(
    <StaticRouter location={`/property/${property.slug}`}>
      <AuthContext.Provider value={{ isAuthenticated: false, savedProperties: [] }}>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/property/:id" element={<PropertyDetails initialListing={property} initialFacts={facts} />} />
          </Routes>
        </Suspense>
        <FloatingWhatsAppButton initialListing={property} />
      </AuthContext.Provider>
    </StaticRouter>
  );
}
