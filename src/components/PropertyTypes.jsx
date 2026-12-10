import { useState } from "react";
import { responsiveImageProps } from "../utils/imageSeo";

const types = [
  {
    title: "Apartments",
    desc: "Modern, aesthetically and well furnished design for new generation",
    image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80",
  },
  {
    title: "Villas",
    desc: "Luxury living in the most serene locations.",
    image: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
  },
  {
    title: "Commercials",
    desc: "Premium office spaces in the heart of the city.",
    image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80",
  },
  {
    title: "Plots",
    desc: "Residential and industrial plots for your next big project.",
    image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80",
  },
];

export default function PropertyTypes() {
  const [activeIndex, setActiveIndex] = useState(0);

  const scroll = (dir) => {
    if (dir === "left") {
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : prev));
    } else {
      setActiveIndex((prev) => (prev < types.length - 1 ? prev + 1 : prev));
    }
  };

  return (
    <section className="bg-slate-50 py-14 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl md:text-4xl">
            Explore Property Types
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-base text-slate-500 sm:mt-3 sm:text-lg">
            Find the perfect property that matches your needs
          </p>
        </div>

        {/* Mobile Carousel - Show only on small screens */}
        <div className="md:hidden mb-8">
          <div className="relative">
            <div className="overflow-hidden rounded-2xl">
              {types.map((item, i) => {
                const isActive = activeIndex === i;
                return (
                  <div
                    key={i}
                    className={`transition-transform duration-500 ease-in-out ${
                      isActive ? "translate-x-0" : "translate-x-full absolute inset-0"
                    }`}
                  >
                    {/* Mobile Property Card */}
                    <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden">
                      <img
                        {...responsiveImageProps(item.image, {
                          alt: item.title,
                          width: 720,
                          height: 480,
                          widths: [360, 520, 720],
                          sizes: "100vw",
                          className: "h-full w-full object-cover",
                        })}
                      />
                      
                      {/* Gradient Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent"></div>
                      
                      {/* Content */}
                      <div className="absolute bottom-4 left-4 right-4 text-white">
                        <h3 className="text-xl font-bold mb-2">{item.title}</h3>
                        <p className="text-sm text-gray-200 line-clamp-2">{item.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mobile Navigation */}
            <div className="flex justify-center gap-3 mt-6">
              <button
                aria-label="Previous property type" onClick={() => scroll("left")}
                disabled={activeIndex === 0}
                className={`w-11 h-11 border rounded-full flex items-center justify-center transition-all
                  ${activeIndex === 0 ? "border-gray-200 text-gray-300 cursor-not-allowed" : "border-gray-400 text-gray-600 hover:bg-white shadow-sm"}`}
              >
                ←
              </button>
              <button
                aria-label="Next property type" onClick={() => scroll("right")}
                disabled={activeIndex === types.length - 1}
                className={`w-11 h-11 border-2 rounded-full flex items-center justify-center transition-all
                  ${activeIndex === types.length - 1 ? "border-gray-200 text-gray-300 cursor-not-allowed" : "border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white shadow-md shadow-blue-100"}`}
              >
                →
              </button>
            </div>

            {/* Mobile Dots */}
            <div className="flex justify-center gap-2 mt-4">
              {types.map((item, i) => (
                <button
                  key={i}
                  onClick={() => setActiveIndex(i)}
                  aria-label={`Show ${item.title}`}
                  aria-current={activeIndex === i}
                  className="grid min-h-11 min-w-6 flex-1 place-items-center"
                ><span className={`h-2 rounded-full ${activeIndex === i ? "w-5 bg-blue-600" : "w-2 bg-gray-500"}`} /></button>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop Interactive Container - Show only on medium screens and up */}
        <div className="hidden md:flex lg:flex-row gap-2 sm:gap-4 h-96 lg:h-[500px] transition-all duration-500 ease-in-out">
          {types.map((item, i) => {
            const isActive = activeIndex === i;
            return (
              <div
                key={i}
                onClick={() => setActiveIndex(i)}
                className={`relative cursor-pointer rounded-xl lg:rounded-[2rem] overflow-hidden transition-all duration-700 ease-in-out 
                  ${isActive ? "flex-[3.5]" : "flex-1"} 
                  group h-full`}
              >
                {/* Background Image with Zoom */}
                <img
                  {...responsiveImageProps(item.image, {
                    alt: item.title,
                    width: 800,
                    height: 600,
                    widths: [360, 520, 800],
                    sizes: isActive ? "45vw" : "15vw",
                    className: `absolute inset-0 h-full w-full object-cover transition-transform duration-1000 ${isActive ? "scale-110" : "scale-100"}`,
                  })}
                />

                {/* Gradient Overlay */}
                <div className={`absolute inset-0 transition-opacity duration-500 bg-gradient-to-t from-black/80 via-black/20 to-transparent 
                  ${isActive ? "opacity-100" : "opacity-60"}`}>
                </div>

                {/* Content */}
                <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-6 right-4 sm:right-6 text-white pointer-events-none">
                  <div className="overflow-hidden">
                    <h3 className={`font-bold transition-all duration-500 whitespace-nowrap ${isActive ? "text-xl sm:text-2xl lg:text-3xl mb-2" : "text-sm sm:text-base lg:text-lg"}`}>
                      {item.title}
                    </h3>
                    
                    {/* Description logic */}
                    <div className={`transition-all duration-500 ease-in-out
                      ${isActive ? "max-h-16 sm:max-h-20 lg:max-h-24 opacity-100" : "max-h-0 opacity-0"}`}>
                      <p className="text-gray-200 text-xs sm:text-sm leading-relaxed max-w-xs sm:max-w-md lg:max-w-lg line-clamp-2 sm:line-clamp-3">
                        {item.desc}
                      </p>
                    </div>

                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Navigation Arrows - Hidden on mobile */}
        <div className="hidden md:flex justify-center gap-4 mt-8">
          <button
            aria-label="Previous property type" onClick={() => scroll("left")}
            disabled={activeIndex === 0}
            className={`w-12 h-12 border rounded-full flex items-center justify-center transition-all
              ${activeIndex === 0 ? "border-gray-200 text-gray-300 cursor-not-allowed" : "border-gray-400 text-gray-600 hover:bg-white shadow-sm"}`}
          >
            ←
          </button>
          <button
            aria-label="Next property type" onClick={() => scroll("right")}
            disabled={activeIndex === types.length - 1}
            className={`w-12 h-12 border-2 rounded-full flex items-center justify-center transition-all
              ${activeIndex === types.length - 1 ? "border-gray-200 text-gray-300 cursor-not-allowed" : "border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white shadow-md shadow-blue-100"}`}
          >
            →
          </button>
        </div>

      </div>
    </section>
  );
}
