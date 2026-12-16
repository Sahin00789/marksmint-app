import React from 'react';
import { useNavigate } from 'react-router-dom';
import { RegisterSchoolModal } from '../components/RegisterSchoolModal.js';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#F4F7F6] px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 80% 0%, rgba(20,184,166,0.14), transparent 55%), radial-gradient(ellipse at 10% 100%, rgba(15,118,110,0.08), transparent 55%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-teal-200/30 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -right-20 h-[26rem] w-[26rem] rounded-full bg-emerald-200/30 blur-3xl"
      />

      <RegisterSchoolModal open onClose={() => navigate('/auth/login', { replace: true })} />
    </div>
  );
};
