import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export function PrimaryButton({
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`tap-target w-full rounded-xl bg-cheese-500 px-5 py-3 text-lg font-semibold text-noir-950 shadow-[0_4px_0_0_theme(colors.cheese.600)] transition active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:bg-noir-700 disabled:text-parchment-200/40 disabled:shadow-none ${className}`}
      {...props}
    />
  );
}

export function SecondaryButton({
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`tap-target w-full rounded-xl border border-noir-700 bg-transparent px-5 py-3 text-base font-medium text-parchment-200 transition active:bg-noir-800 ${className}`}
      {...props}
    />
  );
}

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`tap-target w-full rounded-xl border border-noir-700 bg-noir-900 px-4 py-3 text-lg text-parchment-100 placeholder:text-parchment-200/40 focus:border-cheese-500 focus:outline-none ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`paper-card rounded-2xl p-5 ${className}`}>{children}</div>;
}

export function ScreenTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-display mb-1 text-3xl text-cheese-400">{children}</h1>;
}
