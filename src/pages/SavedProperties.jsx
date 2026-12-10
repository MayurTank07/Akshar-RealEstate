import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Heart } from "lucide-react";
import useAuth from "../contexts/useAuth";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ListingCard from "../components/ListingCard";

export default function SavedProperties() {
  const navigate = useNavigate();
  const { isAuthenticated, savedProperties, toggleSavedProperty } = useAuth();

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="wf-container flex min-h-[70vh] items-center justify-center pt-28">
          <div className="wf-card max-w-lg p-8 text-center shadow-xl">
            <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-blue-50 text-blue-600">
              <Heart size={26} />
            </div>
            <h1 className="text-3xl font-extrabold text-slate-950">Login to View Saved Properties</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Create an account or sign in to save Gujarat properties and revisit them anytime.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => navigate("/login", { state: { redirectTo: "/saved" } })}
                className="wf-btn wf-btn-primary"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate("/register", { state: { redirectTo: "/saved" } })}
                className="wf-btn wf-btn-secondary"
              >
                Register
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="wf-container pt-28 pb-16">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-8 inline-flex items-center gap-2 text-sm font-extrabold text-slate-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Back
        </button>

        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-blue-600">
              Saved
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
              Saved Properties
            </h1>
            <p className="mt-3 max-w-2xl text-slate-600">
              Your shortlisted Akshar Estate The Property HUB homes and investment options.
            </p>
          </div>
          <Link to="/pricing" className="wf-btn wf-btn-secondary w-fit">
            Browse More
            <ArrowRight size={17} />
          </Link>
        </div>

        {savedProperties.length === 0 ? (
          <div className="wf-card p-8 text-center">
            <h2 className="text-2xl font-extrabold text-slate-950">No saved properties yet</h2>
            <p className="mt-2 text-slate-500">Tap the heart on any property card to add it here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {savedProperties.map((property) => (
              <ListingCard saved key={`${property.source}-${property._id || property.id}`} property={property} onSave={() => toggleSavedProperty(property)} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
