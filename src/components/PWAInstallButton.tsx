import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="ติดตั้งเป็น Web App ลงหน้าจอหลัก"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'ติดตั้งแอป' : 'ติดตั้ง Web App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="วิธีเพิ่มลงหน้าจอหลักบน iPhone / iPad"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>ติดตั้งแอป (iOS)</span>
        </button>

        {showIOSGuide && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-5 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-teal-700 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900">
                    ติดตั้งเป็น Web App บน iPhone / iPad
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-teal-700 tabular-nums">1.</span>
                  <span>
                    เปิดหน้านี้ด้วยเบราว์เซอร์ <strong>Safari</strong> แล้วแตะปุ่ม{' '}
                    <span className="inline-flex items-center gap-0.5 font-semibold text-slate-900">
                      แชร์ <Share className="w-3.5 h-3.5 text-teal-700 inline" />
                    </span>{' '}
                    ที่แถบเครื่องมือด้านล่าง
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-teal-700 tabular-nums">2.</span>
                  <span>
                    เลื่อนลงแล้วเลือก <strong>&quot;เพิ่มไปยังหน้าจอโฮม&quot; (Add to Home Screen)</strong>
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-teal-700 tabular-nums">3.</span>
                  <span>
                    กด <strong>เพิ่ม (Add)</strong> เพื่อใช้งานแบบเต็มหน้าจอเหมือนแอปพลิเคชัน
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>ออฟไลน์ — กำลังแสดงข้อมูลที่แคชไว้ในเครื่อง</span>
    </div>
  );
};
