import { appIconSrc } from '../base/looks';
import { useLooks } from '../looks';

/** Noctorium's mark, in the picture the App icon setting chose. */
export function NoctoriumMark() {
  return <img src={appIconSrc(useLooks().appIconStyle)} alt="" />;
}
