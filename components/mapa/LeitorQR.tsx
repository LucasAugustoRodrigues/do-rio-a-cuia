"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

// BarcodeDetector ainda não está nos tipos do TypeScript. Existe no Chrome do Android; no iPhone, não.
type Detector = { detect(fonte: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type ConstrutorDetector = new (opcoes: { formats: string[] }) => Detector;
type Leitor = (video: HTMLVideoElement) => Promise<string[]>;

const SLUG = /^\/p\/([a-z0-9-]{1,40})\/?$/;
const HOSTS = ["do-rio-a-cuia.vercel.app"];

// Só aceita QR de ponto do próprio app (https://do-rio-a-cuia.vercel.app/p/<slug> ou o endereço aberto agora).
// Nunca navega para fora: devolve só o slug.
export function slugDoQR(texto: string, hostAtual: string): string | null {
  try {
    const url = new URL(texto);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.hostname !== hostAtual && !HOSTS.includes(url.hostname)) return null;
    return SLUG.exec(url.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

type Estado = "abrindo" | "lendo" | "sem-suporte" | "sem-permissao" | "invalido";

const TEXTO: Record<Estado, string> = {
  abrindo: "Abrindo a câmera...",
  lendo: "Aponte a câmera para o QR do ponto de venda.",
  "sem-suporte": "Este navegador não abre a câmera. Use a câmera do celular apontada para o QR do ponto.",
  "sem-permissao": "Sem acesso à câmera. Permita a câmera nas configurações do navegador e tente de novo.",
  invalido: "Esse QR não é de um ponto do Do Rio à Cuia. Aponte para o QR do selo.",
};

function temCamera(): boolean {
  return typeof navigator.mediaDevices?.getUserMedia === "function";
}

// Usa o leitor nativo (Chrome do Android) e, sem ele, o jsQR (Safari do iPhone, Chrome do computador).
async function criarLeitor(): Promise<Leitor | null> {
  const Nativo = (window as unknown as { BarcodeDetector?: ConstrutorDetector }).BarcodeDetector;
  if (Nativo) {
    try {
      const detector = new Nativo({ formats: ["qr_code"] });
      return async (v) => (await detector.detect(v)).map((r) => r.rawValue);
    } catch {
      // sem suporte a qr_code: cai no jsQR
    }
  }
  const { default: jsQR } = await import("jsqr");
  const tela = document.createElement("canvas");
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  return async (v) => {
    const { videoWidth: w, videoHeight: h } = v;
    if (!w || !h) return [];
    const escala = Math.min(1, 640 / Math.max(w, h));
    tela.width = Math.round(w * escala);
    tela.height = Math.round(h * escala);
    ctx.drawImage(v, 0, 0, tela.width, tela.height);
    const { data, width, height } = ctx.getImageData(0, 0, tela.width, tela.height);
    const achado = jsQR(data, width, height, { inversionAttempts: "dontInvert" });
    return achado ? [achado.data] : [];
  };
}

export default function LeitorQR({ onFechar }: { onFechar: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const [estado, setEstado] = useState<Estado>(() => (temCamera() ? "abrindo" : "sem-suporte"));

  useEffect(() => {
    fechar.current?.focus();
    if (!temCamera()) return;
    let parado = false;
    let espera = 0;
    let fluxo: MediaStream | null = null;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then(async (s) => {
        fluxo = s;
        if (parado || !video.current) return;
        const ler = await criarLeitor();
        if (!ler) {
          setEstado("sem-suporte");
          return;
        }
        if (parado || !video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        setEstado("lendo");
        const passo = async () => {
          if (parado || !video.current) return;
          try {
            for (const rawValue of await ler(video.current)) {
              const slug = slugDoQR(rawValue, window.location.hostname);
              if (slug) {
                parado = true;
                navigator.vibrate?.(30);
                router.push(`/p/${slug}`);
                return;
              }
              setEstado("invalido");
            }
          } catch {
            // quadro ainda sem imagem
          }
          espera = window.setTimeout(passo, 250);
        };
        passo();
      })
      .catch(() => setEstado("sem-permissao"));

    return () => {
      parado = true;
      window.clearTimeout(espera);
      fluxo?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Conferir selo pelo QR"
      data-leitor-qr
      data-estado={estado}
      onKeyDown={(e) => e.key === "Escape" && onFechar()}
      className="fixed inset-0 z-50 animate-surgir bg-roxo-900 text-branco"
    >
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col px-5 pt-7 pb-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold leading-8">Conferir selo</h2>
          <button
            ref={fechar}
            type="button"
            onClick={onFechar}
            aria-label="Fechar câmera"
            className="grid size-11 place-items-center rounded-full bg-branco/10 transition-transform duration-150 ease-out active:scale-90"
          >
            <X size={24} strokeWidth={2} aria-hidden />
          </button>
        </div>
        <div className="relative mt-6 aspect-square w-full overflow-hidden rounded-[32px] bg-roxo-850">
          <video ref={video} muted playsInline aria-hidden className="size-full object-cover" />
          <div aria-hidden className="absolute inset-[15%] rounded-[24px] border-[3px] border-amarelo" />
        </div>
        <p data-status aria-live="polite" className="mt-5 text-center text-[16px] leading-6">
          {TEXTO[estado]}
        </p>
      </div>
    </div>
  );
}
