import type { IProjectFile } from '@/interfaces';
import { apiFileUrl, formatDuration } from '@/utils';

type VoicePlayerProps = {
  file: IProjectFile;
  seconds: number | null;
};

/** A report's voice message, played from its signed link. */
const VoicePlayer = ({ file, seconds }: VoicePlayerProps) => (
  <audio
    controls
    preload='metadata'
    src={apiFileUrl(file.url)}
    aria-label={
      seconds ? `Mesazhi me zë, ${formatDuration(seconds)}` : 'Mesazhi me zë'
    }
    className='w-full'
  >
    <track kind='captions' />
  </audio>
);

export default VoicePlayer;
