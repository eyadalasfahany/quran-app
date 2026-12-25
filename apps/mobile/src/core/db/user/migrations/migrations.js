// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_user_data.sql';
import m0001 from './0001_recent_listens.sql';
import m0002 from './0002_audio_downloads.sql';
import m0003 from './0003_volatile_madrox.sql';
import m0004 from './0004_unknown_nitro.sql';
import m0005 from './0005_my_duas.sql';
import m0006 from './0006_names_favorites.sql';
import m0007 from './0007_hadith_personal.sql';
import m0008 from './0008_fiqh_chat.sql';
import m0009 from './0009_good_landau.sql';
import m0010 from './0010_cool_loners.sql';
import m0011 from './0011_lovely_maverick.sql';
import m0012 from './0012_khatma_multiple.sql';
import m0013 from './0013_rewards_activity.sql';
import m0014 from './0014_quiz_answers.sql';
import m0015 from './0015_muhasaba_days.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011,
m0012,
m0013,
m0014,
m0015
    }
  }
  