import React, { useState } from 'react';
import { CourseVisualAssetKey, CourseVisualInfo } from '../../data/courseLessonVisuals';
import { Music } from 'lucide-react';

import violaoPosturaImg from '../../assets/images/violao_acordes_postura_1794685194461.jpg';
import violaoDedilhadoImg from '../../assets/images/violao_dedilhado_pima_1794685195462.jpg';
import violaoPestanaImg from '../../assets/images/violao_pestana_harmonia_1794685196577.jpg';
import guitarraHssImg from '../../assets/images/guitarra_hss_anatomia_1794685196028.jpg';
import guitarraPalhetadaImg from '../../assets/images/guitarra_palhetada_caged_1794685195327.jpg';
import guitarraSoloImg from '../../assets/images/guitarra_solo_bend_1794685197402.jpg';
import baixoPizzicatoImg from '../../assets/images/baixo_pizzicato_groove_1794685196724.jpg';
import baixoSlapImg from '../../assets/images/baixo_slap_braco_1794685197444.jpg';
import tecladoPosturaImg from '../../assets/images/teclado_postura_teclas_1794685198945.jpg';
import tecladoHarmoniaImg from '../../assets/images/teclado_harmonia_voicings_1794685198099.jpg';
import bateriaKitImg from '../../assets/images/bateria_kit_conservatorio_1794685198573.jpg';
import bateriaPegadaImg from '../../assets/images/bateria_pegada_baquetas_1794685198662.jpg';

const ASSET_MAP: Record<CourseVisualAssetKey, string> = {
  'violao-postura': violaoPosturaImg,
  'violao-dedilhado': violaoDedilhadoImg,
  'violao-pestana': violaoPestanaImg,
  'guitarra-hss': guitarraHssImg,
  'guitarra-palhetada': guitarraPalhetadaImg,
  'guitarra-solo': guitarraSoloImg,
  'baixo-pizzicato': baixoPizzicatoImg,
  'baixo-slap': baixoSlapImg,
  'teclado-postura': tecladoPosturaImg,
  'teclado-harmonia': tecladoHarmoniaImg,
  'bateria-kit': bateriaKitImg,
  'bateria-pegada': bateriaPegadaImg,
};

interface CourseVisualBannerProps {
  visual: CourseVisualInfo;
  variant?: 'module' | 'lesson';
}

export const CourseVisualBanner: React.FC<CourseVisualBannerProps> = ({
  visual,
  variant = 'lesson',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const src = ASSET_MAP[visual.assetKey];

  return (
    <>
      <figure className="overflow-hidden rounded-2xl border border-[#E8E6E1] dark:border-[#422933] bg-[#F8F7F4] dark:bg-[#1A1216] shadow-xs">
        <div
          onClick={() => !imgFailed && src && setIsZoomed(true)}
          className={`relative w-full overflow-hidden cursor-zoom-in group ${
            variant === 'module' ? 'h-44 sm:h-52' : 'h-48 sm:h-56'
          }`}
          title="Clique para ampliar a imagem"
        >
          {!imgFailed && src ? (
            <img
              src={src}
              alt={visual.alt}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#7B1E2B] via-[#4A0E17] to-[#25252A] flex items-center justify-center">
              <Music className="w-12 h-12 text-white/30" />
            </div>
          )}

          {/* Editorial gradient scrim for crisp contrast on metadata */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none"
          />

          <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 text-white p-2 rounded-xl backdrop-blur-xs text-[10px] font-bold flex items-center gap-1">
            <span>Ampliar</span>
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 text-white pointer-events-none">
            <p className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#F5C542]">
              {visual.instrumentLabel} · {visual.focusLabel}
            </p>
            <h3 className="text-base sm:text-lg font-black tracking-tight leading-snug mt-0.5 text-white">
              {visual.title}
            </h3>
          </div>
        </div>

        <figcaption className="px-4 py-3 text-xs text-[#4D4D54] dark:text-[#B8B3C0] font-medium leading-relaxed bg-white/95 dark:bg-[#22141A]">
          {visual.caption}
        </figcaption>
      </figure>

      {/* Lightbox Modal */}
      {isZoomed && src && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fade-in"
          onClick={() => setIsZoomed(false)}
        >
          <div
            className="relative max-w-5xl w-full bg-[#1A1216] rounded-3xl border border-white/20 overflow-hidden shadow-2xl p-4 sm:p-6 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[10px] font-mono-code font-bold text-[#F5C542] uppercase">
                  {visual.instrumentLabel}
                </span>
                <h3 className="text-lg font-black">{visual.title}</h3>
              </div>
              <button
                onClick={() => setIsZoomed(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
              >
                Fechar [ESC]
              </button>
            </div>
            <div className="relative max-h-[75vh] overflow-auto rounded-2xl bg-black/50 flex items-center justify-center">
              <img
                src={src}
                alt={visual.alt}
                className="max-h-[70vh] w-auto object-contain rounded-xl"
              />
            </div>
            <p className="text-xs text-zinc-300 mt-4 leading-relaxed bg-white/5 p-3 rounded-xl border border-white/10">
              {visual.caption}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
