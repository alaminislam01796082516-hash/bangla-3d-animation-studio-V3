import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Home,
  Laugh,
  Music,
  Frown,
  Sun,
  Volume2,
  VolumeX,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { CameraMode, EmoteType, HudSnapshot, QualityPreset } from '../types';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  snap: HudSnapshot;
  onCameraMode: (m: CameraMode) => void;
  onQuality: (q: QualityPreset) => void;
  onTimeOfDay: (t: 'morning' | 'noon' | 'golden' | 'evening') => void;
  onEmote: (e: EmoteType) => void;
  onToggleVoice: () => void;
  onToggleUiHidden: () => void;
  onToggleEnSubtitle: () => void;
  onTeleport: (x: number, z: number) => void;
  onInteract: () => void;
  onDismount: () => void;
  onJoystick: (x: number, y: number) => void;
  onOfferPrice: (p: number) => void;
  onSubmitOffer: () => void;
  onBuyDirect: () => void;
  onHireEscort: () => void;
  onIssueReceipt: () => void;
  onCloseDialogue: () => void;
  onCloseReceipt: () => void;
  onTriggerScam: () => void;
  onAcceptBroker: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  snap,
  onCameraMode,
  onQuality,
  onTimeOfDay,
  onEmote,
  onToggleVoice,
  onToggleUiHidden,
  onToggleEnSubtitle,
  onTeleport,
  onInteract,
  onDismount,
  onJoystick,
  onOfferPrice,
  onSubmitOffer,
  onBuyDirect,
  onHireEscort,
  onIssueReceipt,
  onCloseDialogue,
  onCloseReceipt,
  onTriggerScam,
  onAcceptBroker,
}) => {
  const [dockOpen, setDockOpen] = useState(true);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'main' | 'studio'>('main');
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActiveRef = useRef(false);

  const handleJoyStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    joyActiveRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent) => {
    if (!joyActiveRef.current) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent) => {
    e.stopPropagation();
    joyActiveRef.current = false;
    setJoyKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const updateJoy = (cx: number, cy: number) => {
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const maxR = rect.width * 0.36;
    const dx = cx - (rect.left + rect.width / 2);
    const dy = cy - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    setJoyKnob({ x: kx, y: ky });
    onJoystick(kx / maxR, ky / maxR);
  };

  // Screen Recorder Mode (key H): hide ALL visual HUD panels, keep virtual joystick active (opacity: 0, pointer-events: auto),
  // and display ONE tiny subtle `H` button pinned at the very bottom edge to restore all UI.
  return (
    <>
      <div
        className="fixed inset-0 z-20 flex flex-col justify-between transition-opacity duration-150 pointer-events-none"
        style={{
          opacity: snap.uiHidden ? 0 : 1,
          visibility: snap.uiHidden ? 'hidden' : 'visible',
        }}
      >
      {/* Top-Left Interactive Minimap */}
      <div className="pointer-events-auto">
        <Minimap
          playerX={snap.playerX}
          playerZ={snap.playerZ}
          playerYaw={snap.playerYaw}
          onTeleport={onTeleport}
        />
      </div>

      {/* Top-Center Minimal Zone Badge (zero pills, clean typographic separator) */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-20">
        <div
          className="px-4 py-1.5 rounded-lg border border-white/15 text-center shadow-md"
          style={{ backgroundColor: 'rgba(15, 23, 22, 0.82)' }}
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-stone-50 whitespace-nowrap">
            <span>{snap.zone.nameEn}</span>
            <span className="text-stone-400" aria-hidden="true">·</span>
            <span className="font-bangla text-emerald-300 font-medium">{snap.zone.nameBn}</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] text-stone-300 font-mono-num">
            <span>৳{snap.money.toLocaleString()}</span>
            {snap.tiedAnimalsCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Tied: {snap.tiedAnimalsCount}</span>
              </>
            )}
            {snap.harvestedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Crops: {snap.harvestedCount}</span>
              </>
            )}
            {snap.hasDrivingLicense && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">License ✓</span>
              </>
            )}
            {snap.hasPostReceipt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300">Post ✓</span>
              </>
            )}
            {snap.carryingTote && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">Tote Bag</span>
              </>
            )}
            {snap.mountedKind === 'airplane' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Alt {snap.altitude}m</span>
              </>
            )}
            {snap.speedKmh > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{snap.speedKmh} km/h</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Subtle Toast Notification */}
      {snap.toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 max-w-[90vw]">
          <div
            className="px-4 py-2 rounded-lg border text-center shadow-lg"
            style={{
              backgroundColor:
                snap.toast.tone === 'warn'
                  ? 'rgba(127, 29, 29, 0.92)'
                  : snap.toast.tone === 'success'
                  ? 'rgba(6, 78, 59, 0.92)'
                  : 'rgba(15, 23, 22, 0.9)',
              borderColor:
                snap.toast.tone === 'warn'
                  ? 'rgba(252, 165, 165, 0.4)'
                  : snap.toast.tone === 'success'
                  ? 'rgba(110, 231, 183, 0.4)'
                  : 'rgba(255, 255, 255, 0.2)',
            }}
          >
            <div className="text-xs font-medium text-white">{snap.toast.textEn}</div>
            <div className="text-[11px] font-bangla text-stone-200">{snap.toast.textBn}</div>
          </div>
        </div>
      )}

      {/* Leading Animal Receipt Gate Warning Strip */}
      {snap.leadingNeedsReceipt && !snap.dialogue && (
        <div className="fixed top-24 right-3 z-20 pointer-events-auto">
          <div
            className="px-3 py-2 rounded-lg border border-amber-400/40 text-right max-w-[230px]"
            style={{ backgroundColor: 'rgba(120, 53, 15, 0.92)' }}
          >
            <div className="text-[11px] font-semibold text-amber-100">Receipt Required (৳200)</div>
            <div className="text-[11px] font-bangla text-amber-200">
              আগে রশিদ কাটুন, তারপর গরু নিয়ে বের হতে পারবেন
            </div>
            <button
              onClick={onIssueReceipt}
              className="mt-1.5 w-full px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-semibold cursor-pointer"
            >
              Pay ৳200 Receipt
            </button>
          </div>
        </div>
      )}

      {/* Fleeing মধ্যস্থকারী Comedic Chase Strip */}
      {snap.brokerChaseActive && !snap.dialogue && (
        <div className="fixed top-24 right-3 z-20 pointer-events-none">
          <div
            className="px-3 py-2 rounded-lg border border-amber-400/40 text-right max-w-[240px]"
            style={{ backgroundColor: 'rgba(120, 53, 15, 0.92)' }}
          >
            <div className="text-[11px] font-semibold text-amber-100 font-bangla">মধ্যস্থকারীকে ধরুন!</div>
            <div className="text-[11px] font-bangla text-amber-200">
              মধ্যস্থকারী টাকা নিয়ে দৌড়েছে! Shift চেপে ধরে ফেলুন
            </div>
          </div>
        </div>
      )}

      {/* Context Interaction Prompt (above bottom dock) */}
      {snap.prompt && !snap.dialogue && !snap.activeReceipt && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            onClick={snap.mountedLabel ? onDismount : onInteract}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-emerald-400/40 text-white text-xs font-medium shadow-lg cursor-pointer"
            style={{ backgroundColor: 'rgba(6, 78, 59, 0.92)' }}
          >
            <span className="px-1.5 py-0.5 rounded bg-emerald-300 text-emerald-950 font-mono-num font-bold text-[10px]">
              {snap.prompt.keyHint}
            </span>
            <span>{snap.prompt.labelEn}</span>
            <span className="text-emerald-200 font-bangla">({snap.prompt.labelBn})</span>
          </button>
        </div>
      )}

      {/* Sprint Stamina Bar (visible when < 98%) */}
      {snap.stamina < 98 && (
        <div className="fixed bottom-[82px] left-1/2 -translate-x-1/2 z-20 w-40 h-1.5 rounded-full bg-black/50 overflow-hidden">
          <div
            className="h-full bg-amber-400 transition-all duration-100"
            style={{ width: `${Math.max(4, snap.stamina)}%` }}
          />
        </div>
      )}

      {/* Compact, Non-Intrusive, Collapsible Dialogue & Bargaining Card */}
      {snap.dialogue && (
        <div className="fixed bottom-20 right-3 z-30 w-[min(310px,86vw)] pointer-events-auto">
          <div
            className="rounded-xl border border-white/20 px-3 py-2 shadow-xl text-stone-100"
            style={{ backgroundColor: 'rgba(15, 23, 22, 0.92)' }}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/10">
              <div className="min-w-0 truncate">
                <span className="text-xs font-semibold text-white font-bangla">{snap.dialogue.speakerName}</span>
                <span className="text-[10px] text-stone-400 ml-1.5 truncate">{snap.dialogue.speakerRole}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={onToggleEnSubtitle}
                  className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                    snap.showEnSubtitle ? 'bg-teal-700 text-white' : 'bg-white/10 text-stone-300'
                  }`}
                  title="Toggle English subtitle"
                >
                  EN
                </button>
                <button
                  onClick={() => setChatMinimized((v) => !v)}
                  className="text-[10px] text-stone-300 hover:text-white px-1 cursor-pointer"
                  aria-label="Minimize chat"
                >
                  {chatMinimized ? '▴' : '▾'}
                </button>
                <button
                  onClick={onCloseDialogue}
                  className="text-[11px] text-stone-400 hover:text-white px-1 cursor-pointer"
                  aria-label="Close chat"
                >
                  ✕
                </button>
              </div>
            </div>

            {!chatMinimized && (
              <>
                {/* Compact Alamin greeting */}
                <div className="mb-1.5 px-2 py-1 rounded bg-teal-950/65 border border-teal-500/20">
                  <div className="text-[11px] text-teal-200 font-bangla leading-snug">
                    <span className="font-semibold text-teal-300 mr-1">Alamin:</span>
                    {snap.dialogue.greetingBn}
                  </div>
                  {snap.showEnSubtitle && (
                    <div className="text-[10px] text-stone-300 leading-tight">{snap.dialogue.greetingEn}</div>
                  )}
                </div>

                {/* Compact reply */}
                <div className="mb-2 px-0.5">
                  <div className="text-[11px] text-amber-200 font-bangla leading-snug">{snap.dialogue.replyBn}</div>
                  {snap.showEnSubtitle && (
                    <div className="text-[10px] text-stone-300 leading-tight">{snap.dialogue.replyEn}</div>
                  )}
                </div>

                {/* Bargaining controls */}
                {snap.dialogue.canBargain && (
                  <div className="space-y-1.5 pt-1.5 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-stone-300">Offer</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        ৳{snap.dialogue.offerPrice.toLocaleString()}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={Math.round(snap.dialogue.askingPrice * 0.65)}
                      max={snap.dialogue.askingPrice}
                      step={500}
                      value={snap.dialogue.offerPrice}
                      onChange={(e) => onOfferPrice(Number(e.target.value))}
                      className="w-full h-1.5 accent-emerald-400 cursor-pointer"
                    />
                    <div className="flex gap-1.5">
                      <button
                        onClick={onSubmitOffer}
                        className="flex-1 px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-semibold cursor-pointer"
                      >
                        Offer
                      </button>
                      <button
                        onClick={onBuyDirect}
                        className="flex-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Buy ৳{(snap.dialogue.askingPrice / 1000).toFixed(0)}k
                      </button>
                      <button
                        onClick={onHireEscort}
                        className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-medium cursor-pointer"
                      >
                        মধ্যস্থকারী
                      </button>
                    </div>
                  </div>
                )}

                {snap.dialogue.bargainStatus === 'receipt_pending' && (
                  <button
                    onClick={onIssueReceipt}
                    className="w-full mt-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Receipt size={13} />
                    <span>Pay ৳200 Receipt (রশিদ)</span>
                  </button>
                )}

                {snap.dialogue.bargainStatus === 'escort_offer' && (
                  <button
                    onClick={onHireEscort}
                    className="w-full mt-1 px-2.5 py-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold cursor-pointer font-bangla"
                  >
                    মধ্যস্থকারীর সাহায্য নিন
                  </button>
                )}

                {snap.dialogue.bargainStatus === 'broker_offer' && (
                  <button
                    onClick={onAcceptBroker}
                    className="w-full mt-1 px-2.5 py-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold cursor-pointer font-bangla"
                  >
                    মধ্যস্থকারী: Pay ৳{snap.dialogue.askingPrice}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Official Haat Receipt Slip Card */}
      {snap.activeReceipt && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 w-[min(340px,90vw)] pointer-events-auto">
          <div className="rounded-xl border-2 border-emerald-700 bg-amber-50 text-stone-900 p-5 shadow-2xl">
            <div className="text-center border-b border-stone-300 pb-2 mb-3">
              <div className="font-bangla text-lg font-bold text-emerald-900">গরুর হাট হাসিলের রশিদ</div>
              <div className="text-[11px] font-mono-num text-stone-600">
                {snap.activeReceipt.id} · {snap.activeReceipt.timestamp}
              </div>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-600">Buyer:</span>
                <span className="font-semibold">{snap.activeReceipt.buyer}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Animal:</span>
                <span className="font-semibold">{snap.activeReceipt.itemLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Receipt Fee:</span>
                <span className="font-mono-num font-bold text-emerald-800">৳{snap.activeReceipt.fee}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Clerk:</span>
                <span className="font-bangla">{snap.activeReceipt.clerkName}</span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-stone-300 text-center text-[11px] text-emerald-800 font-semibold">
              Exit Gate Unlocked — Lead Home to খুঁটি
            </div>
            <button
              onClick={onCloseReceipt}
              className="mt-3 w-full py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-auto fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 flex items-center gap-1 px-3 py-0.5 rounded-t-lg text-[11px] font-medium text-stone-200 border border-b-0 border-white/15 cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 22, 0.85)' }}
        >
          {dockOpen ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
          <span>{dockOpen ? 'Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-white/20 shadow-xl overflow-x-auto max-w-[94vw]"
            style={{ backgroundColor: 'rgba(15, 23, 22, 0.88)' }}
          >
            {/* Tab toggle */}
            <button
              onClick={() => setSettingsTab(settingsTab === 'main' ? 'studio' : 'main')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-200 bg-white/10 hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {settingsTab === 'main' ? 'Studio' : 'Play'}
            </button>

            <div className="w-px h-6 bg-white/15 shrink-0" />

            {settingsTab === 'main' ? (
              <>
                {/* Camera modes */}
                {(['third', 'first', 'orbit'] as CameraMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => onCameraMode(m)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                      snap.cameraMode === m
                        ? 'bg-emerald-600 text-white'
                        : 'text-stone-200 hover:bg-white/10'
                    }`}
                    title={`Camera: ${m}`}
                  >
                    <Camera size={13} />
                    <span className="capitalize">{m === 'third' ? '3rd' : m === 'first' ? '1st' : 'Orbit'}</span>
                  </button>
                ))}

                <div className="w-px h-6 bg-white/15 shrink-0" />

                {/* Emotes: Dance, Cry, Laugh */}
                <button
                  onClick={() => onEmote('dance')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                    snap.emote === 'dance' ? 'bg-amber-500 text-stone-950' : 'text-stone-200 hover:bg-white/10'
                  }`}
                  title="Dance (নাচ)"
                >
                  <Music size={13} />
                  <span className="font-bangla">নাচ</span>
                </button>
                <button
                  onClick={() => onEmote('cry')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                    snap.emote === 'cry' ? 'bg-sky-500 text-stone-950' : 'text-stone-200 hover:bg-white/10'
                  }`}
                  title="Cry (কান্না)"
                >
                  <Frown size={13} />
                  <span className="font-bangla">কান্না</span>
                </button>
                <button
                  onClick={() => onEmote('laugh')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                    snap.emote === 'laugh' ? 'bg-yellow-400 text-stone-950' : 'text-stone-200 hover:bg-white/10'
                  }`}
                  title="Laugh (হাসি)"
                >
                  <Laugh size={13} />
                  <span className="font-bangla">হাসি</span>
                </button>

                <div className="w-px h-6 bg-white/15 shrink-0" />

                <button
                  onClick={() => onTeleport(-50, 22)}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-stone-200 hover:bg-white/10 whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                  title="Return Home"
                >
                  <Home size={13} />
                  <span>Home</span>
                </button>

                {/* Voice Mute Toggle (MUTED/OFF by default) */}
                <button
                  onClick={onToggleVoice}
                  className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                    snap.voiceEnabled ? 'bg-teal-600 text-white' : 'text-stone-300 hover:bg-white/10'
                  }`}
                  title="Toggle Spoken Voice (OFF by default)"
                >
                  {snap.voiceEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  <span>{snap.voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
                </button>

                {/* 1-Click Hide UI (Screen Recorder Mode) */}
                <button
                  onClick={onToggleUiHidden}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-stone-200 hover:bg-white/10 whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                  title="Hide UI / Screen Recorder Mode (H)"
                >
                  <EyeOff size={13} />
                  <span>Record</span>
                </button>
              </>
            ) : (
              <>
                {/* Quality Presets (ZTE 8050 Optimization) */}
                <span className="text-[11px] text-stone-400 px-1 whitespace-nowrap shrink-0">Quality</span>
                {(['low', 'balanced', 'high'] as QualityPreset[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => onQuality(q)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                      snap.quality === q ? 'bg-emerald-600 text-white' : 'text-stone-200 hover:bg-white/10'
                    }`}
                  >
                    {q === 'low' ? 'Mobile Low' : q}
                  </button>
                ))}

                <div className="w-px h-6 bg-white/15 shrink-0" />

                {/* Time of day lighting */}
                <Sun size={13} className="text-amber-300 shrink-0 ml-1" />
                {(['morning', 'noon', 'golden', 'evening'] as const).map((tod) => (
                  <button
                    key={tod}
                    onClick={() => onTimeOfDay(tod)}
                    className={`px-2 py-1.5 rounded-lg text-xs capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                      snap.timeOfDay === tod ? 'bg-amber-500 text-stone-950 font-semibold' : 'text-stone-200 hover:bg-white/10'
                    }`}
                  >
                    {tod}
                  </button>
                ))}

                <div className="w-px h-6 bg-white/15 shrink-0" />

                {/* Trigger comedic chase event */}
                <button
                  onClick={onTriggerScam}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-amber-200 hover:bg-white/10 whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>Chase Event</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
      </div>

      {/* Mobile Touch Virtual Joystick — stays ACTIVE even in Hide UI mode (opacity: 0; pointer-events: auto;) */}
      <div
        ref={joyBaseRef}
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="pointer-events-auto fixed bottom-4 left-4 z-30 w-24 h-24 rounded-full border border-white/25 md:opacity-65 hover:opacity-100 flex items-center justify-center touch-none transition-opacity duration-150"
        style={{
          backgroundColor: 'rgba(15, 23, 22, 0.48)',
          opacity: snap.uiHidden ? 0 : undefined,
        }}
        aria-label="Movement Joystick"
      >
        <div
          className="w-10 h-10 rounded-full bg-white/75 border border-stone-900/30 shadow"
          style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
        />
      </div>

      {/* Single tiny subtle `H` restore button pinned at the very bottom edge when UI is hidden */}
      {snap.uiHidden && (
        <button
          onClick={onToggleUiHidden}
          className="pointer-events-auto fixed bottom-1.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded text-[10px] font-mono-num font-semibold text-white/75 border border-white/20 hover:text-white cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 22, 0.42)' }}
          aria-label="Show UI (H)"
          title="Show UI (H)"
        >
          H
        </button>
      )}
    </>
  );
};
