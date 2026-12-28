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
      'Pitiki es un encanto y fundadora del grupo, pero la fecha de este flyer era muy orientativa, Boni.',
    ],
  },
  {
    trigger: /boda|museo|bellas artes|fundadora/i,
    senderId: 'pitiki',
    senderName: 'Pitiki',
    replies: [
      '¡Ay, qué recuerdo tan bonito! En mi boda en el Museo de Bellas Artes la canción que me hizo VolldepotA fue el temazo de la noche.',
      'Aunque no toque instrumento, ser fundadora con Iker, Oihan y Boni y haberos puesto el nombre es de mis mayores orgullos.',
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
    trigger: /fede|chorip[aá]n|manowar|stratovarius|operad|longitud|gordo/i,
    senderId: 'fede',
    senderName: 'Fede',
    replies: [
      'Oye, estoy gordo como un choripán sí, pero con mi camiseta de Manowar bien puesta y recién operado camino mucho más ligero.',
      '¡Fan acérrimo de Manowar y Stratovarius! Aquí sigo detrás del contenedor con la camiseta puesta y un choripán en cada mano. ¡VolldepotA!',
    ],
  },
  {
    trigger: /ib[aá]n|barbacoa|hinchado|bull/i,
    senderId: 'iban',
    senderName: 'Iban',
    replies: [
      '¡Estoy hinchado, sabes! No me toquéis los chorizos de la barbacoa que os aviso: ¡te van a petar el bull!',
      'Boni, deja de dar voces junto a las brasas que estoy hinchado, sabes. ¡Te van a petar el bull!',
    ],
  },
  {
    trigger: /armon[ií]a|barman|camarero|txus/i,
    senderId: 'camarero',
    senderName: 'Barman del Bar Txus',
    replies: [
      'Todo en la barra del Bar Txus se sirve igual: con armonía.',
      'Podéis gritar lo que queráis en la puerta, pero dentro del Txus se bebe y se echa a la gente... con armonía.',
    ],
  },
  {
    trigger: /rupi|vitoria|futbito|pisa|empresa|curro|trabajo/i,
    senderId: 'shellok',
    senderName: 'Ander (Sherlock)',
    replies: [
      '¡Mirad a Rupi el de Vitoria! ¡Cómo la pisa, cómo la pisa! (Por el balón de futbito, obviamente).',
      'Rupi lleva la calidad de Vitoria en la suela y hasta aguanta a Boni en la misma empresa: ¡cómo la pisa!',
    ],
  },
  {
    trigger: /verde|reserva\s*2|paraninfo|gazte[tx]?e|leioa|dionisos/i,
    senderId: 'sr_verde',
    senderName: 'Sr. Verde',
    replies: [
      '¡Aupa VolldepotA! Desde el primer concierto de Reserva 2 en el Paraninfo de Deusto no habéis fallado a casi ninguno. ¡Sois súper amigos!',
      '¡Qué fiestón histórico cuando toqué en el gaztetxe de Leioa con Discípulos de Dionisos y vinisteis toda la banda a vernos!',
    ],
  },
  {
    trigger: /esqu[ií]|asier|nieve|pies/i,
    senderId: 'pitiki',
    senderName: 'Pitiki',
    replies: [
      '¡Jajaja, no puedo con ese recuerdo! La novia de Asier gordo de la uni con los esquís al revés y solo diciendo «cómo me duelen los pies». ¡Qué risas con Iker, Boni y Tamara!',
      '¡Todavía me lloran los ojos de la risa acordándome de los esquís al revés en aquel viaje!',
    ],
  },
  {
    trigger: /mario|h[aá]bito|saco|rubicundo/i,
    senderId: 'mario',
    senderName: 'Mario',
    replies: [
      '¡Jajaja! Aquí Mario desde el pupitre de al lado de Boni cantando: «¡Hábito de saco y vino rubicundo!».',
      'Boni, en la próxima clase repetimos el dúo de «hábito de saco y vino rubicundo» a pleno pulmón.',
    ],
  },
  {
    trigger: /viguri|unai|casquillo|castillo|l[aá]mpara|apag[oó]n|luz/i,
    senderId: 'unai_viguri',
    senderName: 'Unai Viguri',
    replies: [
      '¡No me lo recordéis! Metí el dedo en un casquillo sin bombilla, dejé el bar entero sin luz y salí gritando mientras llorabais de risa.',
      'Desde aquella cena destroyer de clase no vuelvo a tocar ni un interruptor.',
    ],
  },
  {
    trigger: /ba[ñn]o|cena|carrera|fiesta privada/i,
    senderId: 'javi',
    senderName: 'Javi (17/11)',
    replies: [
      '¡Qué miticazo la cena post-carrera! Todos metidos en el baño del local haciendo fiesta privada fumando cigarrillos y aspirando fuerte el aire del baño.',
      'En esa cena destroyer había más gente dentro del baño que en la barra del bar.',
    ],
  },
  {
    trigger: /arrael|marshall|barakaldo|txupito|cristal|vasos rotos/i,
    senderId: 'arrael',
    senderName: 'Arrael',
    replies: [
      '¡Aquí estoy con el Marshall caliente como en los ensayos! Y de la noche de Barakaldo solo recuerdo lanzar txupitos hacia atrás y el ruido de pisar vasos rotos.',
      '¡Qué partidazos de fútbol con Boni y Oihan y qué borracheras legendarias con la banda!',
    ],
  },
  {
    trigger: /ignacio|fich/i,
    senderId: 'ignacio',
    senderName: 'Ignacio (Fich)',
    replies: [
      '¡Aupa! Aquí Fich, presente en la noche de vasos rotos de Barakaldo y siempre apoyando a VolldepotA.',
      'Si nos juntamos Pibol, Arrael y la banda hoy se repite lo de Barakaldo.',
    ],
  },
  {
    trigger: /pibol|corte ingl[eé]s|tanga|upv/i,
    senderId: 'pibol',
    senderName: 'Pibol',
    replies: [
      '¡Qué pasa chavales! Si hace falta algo de El Corte Inglés casi gratis ya sabéis a quién llamar.',
      '¡El tanga de la fiesta de la UPV de Leioa es patrimonio histórico de Bizkaia!',
    ],
  },
  {
    trigger: /marota|zorroza|sozorra/i,
    senderId: 'marota',
    senderName: 'Marota',
    replies: [
      '¡Aquí Marota desde Zorroza! Bueno, «Sozorra» como lo llama siempre nuestro vecino Fede.',
      'Pitiki y yo nos hicimos amigos porque vivíamos al lado en Zorroza, y con Fede al lado nunca falta la risa.',
    ],
  },
  {
    trigger: /giulio|intercambio|pinch|grasa|camisa blanca|polic[ií]a|coche de alfredo|jugar f[uú]tbol|est[aá]s maric[oó]n/i,
    senderId: 'giulio',
    senderName: 'Giulio',
    replies: [
      '¡Ah! ¡Me gusta jugar fútbol! Cuando viví en casa de Alfredo tocando el bajo y pinchamos su coche borrachos, el abrazo de grasa al policía dejó su camisa blanca como un cuadro abstracto.',
      '¡Qué época con Arrael y Alfredo! ¿Estás maricón? ¡Jajaja, el pobre policía todavía busca el quitamanchas para las manos negras de su camisa blanca!',
    ],
  },
  {
    trigger: /sandra|met[ií]a fichas|fichas/i,
    senderId: 'sandra',
    senderName: 'Sandra',
    replies: [
      '¡Presente en la noche de txupitos y vasos rotos de Barakaldo! Y sí, Unai Viguri no paraba de meterme fichas.',
      'Entre los cristales rotos de Barakaldo y Unai Viguri metiéndome fichas, vaya noche inolvidable.',
    ],
  },
  {
    trigger: /pasku|burgos|[aá]guila|encima de un coche/i,
    senderId: 'pasku',
    senderName: 'Pasku',
    replies: [
      '¡Aupa! Qué descontrol tan bueno en las fiestas de la uni de Burgos bebiendo, fumando y contando el chiste del águila encima de un coche.',
      '¡Cuando volvamos a Burgos me subo a otro coche y os repito el chiste del águila!',
    ],
  },
  {
    trigger: /aguirre.*romo|\bromo\b/i,
    senderId: 'aguirre_romo',
    senderName: 'Aguirre (Romo)',
    replies: [
      '¡Aquí Aguirre de Romo, siempre listo para otra fiesta épica con Boni y VolldepotA!',
      '¡Que no me confundan con el otro Aguirre, que yo soy el amigo de Boni de las fiestas de Romo!',
    ],
  },
  {
    trigger: /aguirre|m[uú]sico profesional/i,
    senderId: 'aguirre_musico',
    senderName: 'Aguirre (músico)',
    replies: [
      '¡Un abrazo, Boni! Para lo que necesite VolldepotA de equipo, sonido o arreglos, aquí tenéis a un amigo músico profesional.',
      'Entre el otro Aguirre (el de Romo) poniendo la fiesta y yo ayudándoos en todo, el concierto sale redondo.',
    ],
  },
  {
    trigger: /casco viejo|gitan|vinos|sanos y salvos/i,
    senderId: 'boni',
    senderName: 'Ibon (Boni)',
    replies: [
      '¡Qué gran día con Arrael en el Casco Viejo! Unos vinos para quitar la vergüenza, todo el repertorio, unas gitanas guapísimas y casi perdemos las guitarras, pero volvimos en tren sanos y salvos.',
      'De las mejores tardes de nuestra vida: guitarra al aire libre en el Casco Viejo con Arrael y vuelta en tren con las guitarras enteras.',
    ],
  },
  {
    trigger: /alfredo|vaginal intruder|voy de perfa|perfa/i,
    senderId: 'alfredo',
    senderName: 'Alfredo',
    replies: [
      '¡Voy de perfa! He pasado todo el setlist de VolldepotA por Excel y solo tengo una cosa más que añadir: ¡vaginal intruder!',
      'Tranquilos chavales, que hoy voy de perfa. Eso sí, ¡vaginal intruder!',
    ],
  },
  {
    trigger: /slash|sepultura|cavalera|les paul/i,
    senderId: 'boni',
    senderName: 'Ibon (Boni)',
    replies: [
      '¡Soy fan acérrimo de Slash! Tengo su guitarra (o muy parecida) y encima la guitarra del cantante de Sepultura. ¡Arsenal de lujo para VolldepotA!',
      'Con la guitarra tipo Slash en una mano y la del cantante de Sepultura en la otra, esta noche hacemos historia.',
    ],
  },
  {
    trigger: /olatz|olash|janire|vilarock|a dolor/i,
    senderId: 'olatz',
    senderName: 'Olatz (Olash)',
    replies: [
      '¡Supervivientes del Vilarock! Todas las bandas con Alfredo, Janire, mi hermano Aguirre y toda la tropa casi no lo contamos... ¡de ahí salió «¡A Dolor!»!',
      '¡Que suene «¡A Dolor!» bien alto por el Vilarock!',
    ],
  },
];

const FALLBACK_REPLIES: Array<{ senderId: CastMemberId; senderName: string; text: string }> = [
  {
    senderId: 'alfredo',
    senderName: 'Alfredo',
    text: 'He anotado esa frase en el acta de Deusto. Hoy voy de perfa... ¡vaginal intruder!',
  },
  {
    senderId: 'shellok',
    senderName: 'Ander (Sherlock)',
    text: 'Dato 100% verídico: acabo de ver a Tom Araya tomando un zurito en la esquina de Deusto. (Es mentira).',
  },
  {
    senderId: 'pitiki',
    senderName: 'Pitiki',
    text: '¡Aupa chicos, que yo siempre creo en vosotros! Como fundadora de VolldepotA ya os digo que la vais a liar bien gorda hoy.',
  },
  {
    senderId: 'javi',
    senderName: 'Javi (17/11)',
    text: '¡Esto me recuerda a cuando me hice mi primer cigarro el 17/11!',
  },
  {
    senderId: 'fede',
    senderName: 'Fede',
    text: '¡Hoy llevo la camiseta de Manowar —y mañana la de Stratovarius—! Como me quite más longitud en la próxima operación me quedo más corto que el solo de Boni. ¡Traed choripanes!',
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
