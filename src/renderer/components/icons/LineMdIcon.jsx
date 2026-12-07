import React, {forwardRef} from 'react';
import {styled} from '@mui/material/styles';
import {iconUrls} from './iconUrls';

const sizes = {inherit: 'inherit', small: 20, medium: 24, large: 35};
const IconRoot = styled('span', {
  name: 'LopstaIcon',
  slot: 'Root',
  shouldForwardProp: prop => !['ownerState', 'theme', 'sx', 'as'].includes(prop),
})(({theme, ownerState}) => ({
  display: 'inline-block',
  width: '1em',
  height: '1em',
  flexShrink: 0,
  verticalAlign: 'middle',
  fontSize: sizes[ownerState.fontSize] ?? ownerState.fontSize,
  color: ownerState.color === 'inherit' ? 'inherit'
    : ownerState.color === 'action' ? theme.palette.action.active
    : ownerState.color === 'disabled' ? theme.palette.action.disabled
    : theme.palette[ownerState.color]?.main ?? ownerState.color,
  backgroundColor: 'currentColor',
  maskRepeat: 'no-repeat',
  maskPosition: 'center',
  maskSize: 'contain',
  WebkitMaskRepeat: 'no-repeat',
  WebkitMaskPosition: 'center',
  WebkitMaskSize: 'contain',
  '@media (forced-colors: active)': {forcedColorAdjust: 'auto'},
}));

/** Local asset URLs only; no icon service, SVG markup or remote requests. */
export const LineMdIcon = forwardRef(function LineMdIcon({
  name, fontSize = 'medium', color = 'inherit', titleAccess, className = '', style, ...props
}, ref) {
  const url = iconUrls[name];
  if (!url) throw new Error('Unbekanntes lokales Line-MD-Icon: ' + name);
  return <IconRoot {...props} ref={ref} ownerState={{fontSize, color}}
    className={'LopstaIcon-root ' + className} data-icon={'line-md:' + name}
    role={titleAccess ? 'img' : undefined} aria-label={titleAccess || undefined}
    aria-hidden={titleAccess ? undefined : true} title={titleAccess}
    style={{maskImage: `url("${url}")`, WebkitMaskImage: `url("${url}")`, ...style}}/>;
});

export function createIcon(name) {
  const Icon = forwardRef((props, ref) => <LineMdIcon {...props} name={name} ref={ref}/>);
  Icon.displayName = 'LineMd(' + name + ')';
  return Icon;
}
