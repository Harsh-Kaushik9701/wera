import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

/** Desktop-only post-processing: ambient occlusion, gentle bloom, neutral tone mapping, vignette. */
export default function JourneyEffects({ hq }: { hq: boolean }) {
  return (
    <EffectComposer multisampling={hq ? 4 : 0} enableNormalPass={false}>
      <N8AO aoRadius={0.55} intensity={hq ? 2.4 : 1.6} distanceFalloff={0.8} halfRes quality={hq ? 'medium' : 'performance'} />
      <Bloom intensity={0.35} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Vignette offset={0.28} darkness={0.55} />
    </EffectComposer>
  );
}
