import {Eye,EyeOff} from 'lucide-react';
import { useState } from 'react';
import { View } from '../../platform/elements';
import Button from '../platform-button';
import TextField from './text-field';
import type { TextFieldProps } from './types';
export default function PasswordField(props: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  return <View className='auth-page__field warm-password-field'><TextField {...props} autoComplete={props.autoComplete ?? 'new-password'} max={128} password={!visible} /><Button className='auth-page__link' disabled={Boolean(props.disabled)} onClick={() => setVisible(v => !v)}><span>{visible ? '隐藏密码' : '显示密码'}</span>{visible?<EyeOff aria-hidden='true'/>:<Eye aria-hidden='true'/>}</Button></View>;
}
