import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hzinventory.app',
  appName: 'hz inventory',
  webDir: 'out',
  server: {
    url: 'https://linux204.vercel.app/',
    cleartext: true
  }
};

export default config;
