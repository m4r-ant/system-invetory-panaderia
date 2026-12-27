import logo from './brand/logo.svg';
import mark from './brand/mark.svg';

export function BrandLogo(){
 return <img className="brand-logo" src={logo.src} width={logo.width} height={logo.height} alt="Universal, Panadería y Pastelería"/>;
}
export function BrandMark(){
 return <img className="brand-mark" src={mark.src} width={mark.width} height={mark.height} alt=""/>;
}
