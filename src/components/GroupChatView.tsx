import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { TransparentActor } from './TransparentActor';
import { CHAT_PARTICIPANTS } from '../data/socialData';
import type { BandMemberId, BandProfile, CastMemberId, ChatMessage } from '../types/game';

interface GroupChatViewProps {
  messages: ChatMessage[];
  activeMember: BandMemberId;
  profiles: Record<BandMemberId, BandProfile>;
  currentLocationName: string;
  onSendMessage: (text: string) => void;
  onIncomingReply: (senderId: CastMemberId, senderName: string, text: string) => void;
}

const CONTEXT_REPLIES: Array<{
  trigger: RegExp;
  senderId: CastMemberId;
  senderName: string;
  replies: string[];
}> = [
  {
    trigger: /queen|freddie|vinilo|disco/i,
    senderId: 'walden',
    senderName: 'David (Walden)',
    replies: [
      'Destruir un vinilo de Queen no os va a enseñar a hacer un solo decente, Iker, pero respeto la convicción filosófica.',
      'Oihan, cuidado que el barman del Txus cobra los vinilos rotos a precio de oro.',
    ],
  },
  {
    trigger: /slayer|araya|riff|guitarra|bajo|pantera|death|cigarro|fumar|17\/11/i,
    senderId: 'javi',
    senderName: 'Javi (17/11)',
    replies: [
      'El 17/11 me hice un cigarro por primera vez mientras sonaba Reign in Blood y casi me quedo en el sitio de la risa.',
      'Desde mi primer cigarro del 17/11 sé que Tom Araya aprobaría vuestras ganas, aunque tapándose los oídos.',
    ],
  },
  {
    trigger: /metro|encerrados|tren|puerta|sherlock|mentira/i,
    senderId: 'shellok',
    senderName: 'Ander (Sherlock)',
    replies: [
      'Totalmente confirmado por mis fuentes: el último metro hoy pasa a las 03:30 y tiene barra libre dentro. (Mentira absoluta).',
      'Tranquilos, esa puerta se abre sola si decís tres veces "God Save the Queen". (También es mentira).',
    ],
  },
  {
    trigger: /concierto|fecha|biblioteca|hora|sala|pitiki/i,
    senderId: 'tamara',
    senderName: 'Tamara',
    replies: [
      'En serio me habéis traído a una biblioteca municipal clausurada... al menos aquí hay silencio para pensar en mis decisiones vitales.',
      'Pitiki dice que "la fecha era orientativa". Qué maravilla de gestión, Boni.',
    ],
  },
  {
    trigger: /patricia|novia|guapa|boni/i,
    senderId: 'patricia',
    senderName: 'Patricia',
    replies: [
      'Aquí estoy, viendo desde casa cómo mi novio e Iker con Oihan montan otro caos histórico en Bilbao. ¡Suerte, Boni!',
      'Boni, cuando acabéis de exorcizar vinilos de Queen me avisas y vamos a cenar algo decente.',
    ],
  },
  {
    trigger: /fede|chorip[aá]n|esnif|nariz|operad|longitud|gordo/i,
    senderId: 'fede',
    senderName: 'Fede',
    replies: [
      '¡*SNIFF, SNIFF*! Oye, estoy gordo como un choripán sí, pero desde que me operé para quitarme longitud de pene camino mucho más ligero.',
      '¡*SNIFF*! Aquí sigo esnifando por la nariz detrás del contenedor con un choripán en cada mano. ¡VolldepotA!',
    ],
  },
];

const FALLBACK_REPLIES: Array<{ senderId: CastMemberId; senderName: string; text: string }> = [
  {
    senderId: 'alfredo',
    senderName: 'Alfredo',
    text: 'He anotado esa frase en el acta de Deusto. Mañana tenemos práctica a las 9:00, por cierto.',
  },
  {
    senderId: 'shellok',
    senderName: 'Ander (Sherlock)',
    text: 'Dato 100% verídico: acabo de ver a Tom Araya tomando un zurito en la esquina de Deusto. (Es mentira).',
  },
  {
    senderId: 'pitiki',
    senderName: 'Pitiki',
    text: 'Confía en el proceso, tío. Cuando toquéis en la biblioteca se va a caer el techo.',
  },
  {
    senderId: 'javi',
    senderName: 'Javi (17/11)',
    text: '¡Esto me recuerda a cuando me hice mi primer cigarro el 17/11!',
  },
  {
    senderId: 'fede',
    senderName: 'Fede',
    text: '¡*SNIFF*! Como me quite más longitud en la próxima operación me quedo más corto que el solo de Boni. ¡Traed choripanes!',
  },
];

export const GroupChatView: React.FC<GroupChatViewProps> = ({
  messages,
  activeMember,
  profiles,
  currentLocationName,
  onSendMessage,
  onIncomingReply,
}) => {
  const [inputText, setInputText] = useState('');
  const [typingParticipant, setTypingParticipant] = useState<string | null>(null);
  const [liveStatuses, setLiveStatuses] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    CHAT_PARTICIPANTS.forEach((p) => {
      initial[p.id] = p.statusPool[0];
    });
    return initial;
  });

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setLiveStatuses((prev) => {
        const next = { ...prev };
        const randomParticipant = CHAT_PARTICIPANTS[Math.floor(Math.random() * CHAT_PARTICIPANTS.length)];
        const pool = randomParticipant.statusPool;
        next[randomParticipant.id] = pool[Math.floor(Math.random() * pool.length)];
        return next;
      });
    }, 3200);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingParticipant]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;

    onSendMessage(trimmed);
    setInputText('');

    const matchedRule = CONTEXT_REPLIES.find((r) => r.trigger.test(trimmed));
    const chosen = matchedRule
      ? {
          senderId: matchedRule.senderId,
          senderName: matchedRule.senderName,
          text: matchedRule.replies[Math.floor(Math.random() * matchedRule.replies.length)],
        }
      : FALLBACK_REPLIES[Math.floor(Math.random() * FALLBACK_REPLIES.length)];

    setTypingParticipant(chosen.senderName);
    window.setTimeout(() => {
      setTypingParticipant(null);
      onIncomingReply(chosen.senderId, chosen.senderName, chosen.text);
    }, 1150);
  };

  const activeProfile = profiles[activeMember];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Real-Time Activity Roster */}
      <aside className="lg:col-span-4 bg-[#141720] border border-white/10 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-display text-xl text-white">Actividad en Tiempo Real</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Compañeros de Deusto conectados ahora · Escena: {currentLocationName}
          </p>
        </div>

        <ul className="divide-y divide-white/10">
          {CHAT_PARTICIPANTS.map((person) => (
            <li key={person.id} className="py-3 first:pt-1 last:pb-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{person.name}</span>
                <span className="text-[11px] text-zinc-400">{person.role}</span>
              </div>
              <p className="text-xs text-amber-300 mt-0.5">
                {typingParticipant === person.name ? 'Escribiendo mensaje...' : liveStatuses[person.id]}
              </p>
            </li>
          ))}
        </ul>
      </aside>

      {/* Right: Group Chat Thread */}
      <section className="lg:col-span-8 bg-[#141720] border border-white/10 rounded-lg flex flex-col h-[560px]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TransparentActor
              src={activeProfile.avatarUrl}
              alt={activeProfile.name}
              className="w-9 h-9 rounded-full object-cover object-top bg-[#0B0D12] border border-white/15 shrink-0"
            />
            <div>
              <h2 className="font-display text-xl text-white leading-none">Deusto Thrash Chat</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Conectado como {activeProfile.name} · {activeProfile.currentMood}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-tab text-zinc-400">{messages.length} mensajes</span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.isOwn ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-2 text-[11px] text-zinc-400 mb-1">
                <span className={msg.isOwn ? 'text-red-400 font-semibold' : 'text-amber-300 font-semibold'}>
                  {msg.senderName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tab">{msg.time}</span>
              </div>
              <div
                className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed border ${
                  msg.isOwn
                    ? 'bg-red-950/60 border-red-500/35 text-zinc-100'
                    : 'bg-[#0B0D12] border-white/10 text-zinc-200'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {typingParticipant && (
            <div className="text-xs text-amber-300 italic pt-1">
              {typingParticipant} está escribiendo en tiempo real...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-white/10 flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Escribe al grupo como ${activeProfile.name}...`}
            className="flex-1 bg-[#0B0D12] border border-white/15 rounded px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Enviar
          </button>
        </form>
      </section>
    </div>
  );
};
