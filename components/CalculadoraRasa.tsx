"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { diaMesDeISO, formatarReais } from "@/lib/formato";

type Props = { dia: string; hoje: boolean; media: number; minimo: number; maximo: number };

const MAXIMO = 999;

const botao =
  "grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-roxo-700 text-roxo-700 transition-transform duration-150 ease-out active:scale-90";

export default function CalculadoraRasa({ dia, hoje, media, minimo, maximo }: Props) {
  const [texto, setTexto] = useState("10");
  const qtd = Math.min(MAXIMO, Number.parseInt(texto, 10) || 0);
  const quando = hoje ? "pela média de hoje" : `pela média de ${diaMesDeISO(dia)}`;

  function somar(n: number) {
    setTexto(String(Math.max(0, Math.min(MAXIMO, qtd + n))));
  }

  return (
    <section data-calculadora aria-labelledby="calculadora-titulo" className="rounded-[32px] bg-branco px-5 pt-[18px] pb-5">
      <h2 id="calculadora-titulo" className="text-[20px] font-bold leading-7 text-roxo-900">
        Quanto vou receber?
      </h2>
      <label htmlFor="calculadora-qtd" className="mt-3 block text-[14px] leading-5 text-roxo-texto-2">
        Rasas que vou vender
      </label>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={() => somar(-1)} aria-label="Menos uma rasa" className={botao}>
          <Minus size={20} strokeWidth={2.25} aria-hidden />
        </button>
        <input
          id="calculadora-qtd"
          data-qtd
          inputMode="numeric"
          autoComplete="off"
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/\D/g, "").slice(0, 3))}
          className="h-12 w-full min-w-0 rounded-[16px] border border-bege-borda bg-creme-card text-center text-[22px] font-bold text-roxo-900 tabular-nums"
        />
        <button type="button" onClick={() => somar(1)} aria-label="Mais uma rasa" className={botao}>
          <Plus size={20} strokeWidth={2.25} aria-hidden />
        </button>
      </div>
      <p data-total aria-live="polite" className="mt-4 text-[28px] font-extrabold leading-8 text-roxo-900 tabular-nums">
        {formatarReais(qtd * media)}
      </p>
      <p className="mt-1 text-[14px] leading-5 text-roxo-texto-2">
        {qtd === 1 ? "1 rasa" : `${qtd} rasas`} {quando}
      </p>
      <p data-faixa className="text-[14px] leading-5 text-roxo-texto-2 tabular-nums">
        Entre {formatarReais(qtd * minimo)} e {formatarReais(qtd * maximo)}
      </p>
    </section>
  );
}
