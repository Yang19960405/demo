import './index.scss';

export type SkeletonVariant = 'page' | 'form' | 'list' | 'summary' | 'report';
export default function LoadingSkeleton({ variant = 'page', label = '正在加载' }: { variant?: SkeletonVariant; label?: string }) {
  return <div className={'ui-skeleton ui-skeleton--' + variant} role='status' aria-label={label}>
    <div className='ui-skeleton__shapes' aria-hidden='true'>
      {(variant === 'page' || variant === 'form') && <div className='ui-skeleton__field'><span className='ui-skeleton__block ui-skeleton__label' /><span className='ui-skeleton__block ui-skeleton__input' /></div>}
      {(variant === 'summary' || variant === 'report') && <div className='ui-skeleton__metrics'>
        {Array.from({ length: variant === 'summary' ? 3 : 4 }, (_, i) => <div className='ui-skeleton__field' key={i}><span className='ui-skeleton__block ui-skeleton__label' /><span className='ui-skeleton__block ui-skeleton__amount' /></div>)}
      </div>}
      {variant !== 'summary' && variant !== 'report' && Array.from({ length: variant === 'form' ? 3 : 4 }, (_, i) => <div className='ui-skeleton__row' key={i}>
        {variant !== 'form' && <span className='ui-skeleton__block ui-skeleton__icon' />}
        <div className='ui-skeleton__field'><span className='ui-skeleton__block ui-skeleton__name' /><span className={'ui-skeleton__block ' + (variant === 'form' ? 'ui-skeleton__input' : 'ui-skeleton__detail')} /></div>
      </div>)}
    </div>
  </div>;
}
