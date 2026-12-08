import { Platform } from "react-native";

export const PROD_API_URL = "https://educ-back.onrender.com";

export const DEV_API_URL = Platform.select({ android: "http://10.0.2.2:8000", default: "http://localhost:8000" });

export const DEFAULT_API_URL = __DEV__ ? DEV_API_URL : PROD_API_URL;

export const WEB_URL = __DEV__ ? DEV_API_URL.replace(":8000", ":5173") : "https://educ-front-one.vercel.app";

export const APP_VERSION = "1.4.0";

export const GOOGLE_WEB_CLIENT_ID = "262811503749-lrprlllih7qdfu74hvadvuekdu00gisi.apps.googleusercontent.com";
