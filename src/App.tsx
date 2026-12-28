import { useEffect, useRef, useState } from 'react';
import { BanglaStudioEngine } from './interactions/engine';
import { HudSnapshot } from './types';
import { HudOverlay } from './ui/HudOverlay';

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BanglaStudioEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new BanglaStudioEngine(container, (next) => {
        setSnap(next);
      });
      engineRef.current = engine;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to initialize 3D WebGL view.');
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  if (errorMsg) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#1c2824] text-stone-100 p-6 text-center">
        <h1 className="text-xl font-bold mb-2">Bangla 3D Animation Studio</h1>
        <p className="text-sm text-stone-300 max-w-md">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1c2824]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {snap && (
        <HudOverlay
          snap={snap}
          onCameraMode={(m) => engineRef.current?.setCameraMode(m)}
          onQuality={(q) => engineRef.current?.setQuality(q)}
          onTimeOfDay={(t) => engineRef.current?.setTimeOfDay(t)}
          onEmote={(e) => engineRef.current?.triggerEmote(e)}
          onToggleVoice={() => engineRef.current?.toggleVoice()}
          onToggleUiHidden={() => engineRef.current?.toggleUiHidden()}
          onToggleEnSubtitle={() => engineRef.current?.toggleEnSubtitle()}
          onTeleport={(x, z) => engineRef.current?.teleportTo(x, z)}
          onInteract={() => engineRef.current?.triggerInteract()}
          onDismount={() => engineRef.current?.dismount()}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onOfferPrice={(p) => engineRef.current?.setOfferPrice(p)}
          onSubmitOffer={() => engineRef.current?.submitBargainOffer()}
          onBuyDirect={() => engineRef.current?.buyDirectNow()}
          onHireEscort={() => engineRef.current?.hireEscortForDeal()}
          onIssueReceipt={() => engineRef.current?.issueReceipt()}
          onCloseDialogue={() => engineRef.current?.closeDialogue()}
          onCloseReceipt={() => engineRef.current?.closeReceipt()}
          onTriggerScam={() => engineRef.current?.triggerScamEvent()}
          onAcceptBroker={() => engineRef.current?.acceptBroker()}
        />
      )}
    </div>
  );
}

export default App;
