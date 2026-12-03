import type { ImgHTMLAttributes } from 'react';
import { availableArtwork } from './assets';
// Only supplied source files are used. Missing artwork is a fidelity blocker, never replaced.
export default function WarmArtwork({ name, ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {name: keyof typeof availableArtwork}) {
 const src = availableArtwork[name]; return src ? <img src={src} alt='' {...props} /> : null;
}
