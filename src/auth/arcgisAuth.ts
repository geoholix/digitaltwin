import OAuthInfo from "@arcgis/core/identity/OAuthInfo.js";
import esriId from "@arcgis/core/identity/IdentityManager.js";
import { arcgisConfig, setArcGISIdentityEnabled } from "../config/arcgis.js";

export type AuthState =
  | { status: "unconfigured"; message: string }
  | { status: "signed-out"; message: string }
  | { status: "signed-in"; userId: string };

const sharingUrl = `${arcgisConfig.portalUrl}/sharing`;
let initialized = false;

export async function initializeArcGISAuth(): Promise<AuthState> {
  if (!arcgisConfig.appId) {
    return {
      status: "unconfigured",
      message: "OAuth belum dikonfigurasi. Isi VITE_ARCGIS_APP_ID.",
    };
  }

  if (!initialized) {
    const oauthInfo = new OAuthInfo({
      appId: arcgisConfig.appId,
      portalUrl: arcgisConfig.portalUrl,
      flowType: "auto",
    });
    esriId.registerOAuthInfos([oauthInfo]);
    initialized = true;
  }

  try {
    const credential = await esriId.checkSignInStatus(sharingUrl);
    setArcGISIdentityEnabled(true);
    return {
      status: "signed-in",
      userId: credential.userId || "Pengguna ArcGIS",
    };
  } catch (error) {
    const detail = getErrorMessage(error).replace(/[.!?]+$/, "");
    return {
      status: "signed-out",
      message: `Belum ada sesi ArcGIS aktif atau ArcGIS Online tidak dapat dijangkau: ${detail}. Klik Login untuk mencoba.`,
    };
  }
}

export async function signInToArcGIS(): Promise<string> {
  if (!arcgisConfig.appId) {
    throw new Error("OAuth belum dikonfigurasi. Isi VITE_ARCGIS_APP_ID.");
  }

  const credential = await esriId.getCredential(sharingUrl);
  setArcGISIdentityEnabled(true);
  return credential.userId || "Pengguna ArcGIS";
}

export function signOutFromArcGIS(): void {
  esriId.destroyCredentials();
  setArcGISIdentityEnabled(false);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = error.message;
    if (typeof message === "string" && message) {
      return message;
    }
  }
  return "Terjadi kesalahan yang tidak diketahui.";
}
