import type {ReactNode} from 'react';
import Button from '../platform-button';
import WarmIcon from './icon';
import type {WarmIconName} from './icon';
export default function WarmRow({title,description,icon,value,badge,children,onClick,disabled=false,accessibleName}:{title:ReactNode;description?:ReactNode;icon?:WarmIconName;value?:ReactNode;badge?:ReactNode;children?:ReactNode;onClick?:()=>void;disabled?:boolean;accessibleName?:string}) {
  const body=<>{icon&&<WarmIcon name={icon} className='warm-row__icon'/>}<span className='warm-row__body'><span className='warm-row__title'>{title}{badge&&<span className='web-badge'>{badge}</span>}</span>{description&&<span className='warm-row__description'>{description}</span>}{children}</span>{value&&<span className='warm-row__value'>{value}</span>}{onClick&&<span className='warm-row__chevron' aria-hidden='true'>›</span>}</>;
  return onClick?<Button className='warm-row' {...(accessibleName?{accessibleName}:{})} disabled={disabled} onClick={onClick}>{body}</Button>:<div className='warm-row'>{body}</div>;
}
