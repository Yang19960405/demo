import { useState } from 'react';
import { View } from '../../platform/elements';
import Button from '../platform-button';
import TextField from './text-field';
import type { TextFieldProps } from './types';
export default function PasswordField(props: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  return <View className='auth-page__field'><TextField {...props} autoComplete={props.autoComplete ?? 'new-password'} max={128} password={!visible} /><Button className='auth-page__link' disabled={Boolean(props.disabled)} onClick={() => setVisible(v => !v)}>{visible ? '隐藏密码' : '显示密码'}</Button></View>;
}
