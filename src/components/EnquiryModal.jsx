import { lazy, Suspense, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { trackAnalyticsEvent, trackPropertyEvent } from '../utils/analytics';

const EnquiryForm = lazy(() => import('../pages/Enquiry'));

export default function EnquiryModal({ isOpen, onClose, property }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (!isOpen) return;
    const element = dialog.current;
    element.showModal();
    if (property) trackPropertyEvent("inquiry_form_opened", property, { formType: "whatsapp-visit" });
    else trackAnalyticsEvent("inquiry_form_opened", { metadata: { formType: "modal-enquiry" } });
    return () => element.close();
  }, [isOpen, property]);

  if (!isOpen) return null;

  return (
    <dialog ref={dialog} onCancel={onClose} aria-label={property ? "Property enquiry on WhatsApp" : "Property enquiry"}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[min(28rem,calc(100vw-1.5rem))] rounded-[1.6rem] bg-transparent backdrop:bg-slate-950/60 backdrop:backdrop-blur-md">
      <div className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-auto p-5 rounded-[1.6rem] bg-white shadow-2xl ring-1 ring-white/25 animate-in zoom-in duration-300 sm:p-7 sm:rounded-[2rem]">
        <button
          onClick={onClose}
          aria-label="Close enquiry form"
          className="absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-lg transition hover:border-slate-300 hover:text-slate-900"
        >
          <X size={18} />
        </button>
        
        <div className="h-full overflow-hidden">
          <Suspense fallback={<div className="flex h-full items-center justify-center text-sm font-bold text-slate-500">Loading enquiry form...</div>}>
            <EnquiryForm isModal property={property} />
          </Suspense>
        </div>
      </div>
    </dialog>
  );
}
