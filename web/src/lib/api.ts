// External services — same ones the mobile app uses (services/api.ts).

const env = import.meta.env;
const RAPIDAPI_HOST = env.EXPO_PUBLIC_RAPIDAPI_HOST || "ig-downloader-api.p.rapidapi.com";

export interface InstagramData {
  videoUrl: string;
  thumbnailUrl: string;
  captionText: string;
}

/** Strip tracking params so the same reel always has the same URL. */
export function cleanInstagramUrl(url: string): string {
  return url.trim().split("?")[0];
}

/** Instagram's own embeddable player for a reel/post link. */
export function getEmbedUrl(instagramUrl: string): string | null {
  const m = instagramUrl?.match(/instagram\.com\/(?:[^/]+\/)?(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  return m ? `https://www.instagram.com/p/${m[1]}/embed/` : null;
}

/** Fetch direct video/thumbnail URLs and caption via the RapidAPI scraper. */
export async function fetchInstagramData(url: string): Promise<InstagramData> {
  const empty = { videoUrl: "", thumbnailUrl: "", captionText: "" };
  try {
    const res = await fetch(
      `https://${RAPIDAPI_HOST}/get_media_data.php?reel_post_code_or_url=${encodeURIComponent(url)}&type=reel`,
      {
        headers: {
          "x-rapidapi-key": env.EXPO_PUBLIC_RAPIDAPI_KEY || "",
          "x-rapidapi-host": RAPIDAPI_HOST,
        },
      }
    );
    if (!res.ok) return empty;
    const data = await res.json();
    return {
      videoUrl:
        data.video_url ??
        data.video_versions?.[0]?.url ??
        data.media?.video_versions?.[0]?.url ??
        data.items?.[0]?.video_versions?.[0]?.url ??
        "",
      thumbnailUrl:
        data.thumbnail_src ??
        data.display_url ??
        data.image_versions2?.candidates?.[0]?.url ??
        data.media?.image_versions2?.candidates?.[0]?.url ??
        data.items?.[0]?.image_versions2?.candidates?.[0]?.url ??
        data.thumbnail_url ??
        "",
      captionText:
        data.caption?.text ??
        data.items?.[0]?.caption?.text ??
        data.edge_media_to_caption?.edges?.[0]?.node?.text ??
        "",
    };
  } catch (error) {
    console.warn("fetchInstagramData failed:", error);
    return empty;
  }
}

/** OpenGraph thumbnail via Microlink, used when the scraper returns none. */
export async function fetchThumbnail(url: string): Promise<string> {
  try {
    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
    const data = await res.json();
    return data.status === "success" ? data.data?.image?.url ?? "" : "";
  } catch {
    return "";
  }
}

/** Turn a reel caption into a structured note (recipe, workout, or key points). */
export async function generateSummary(caption: string): Promise<string> {
  const apiKey = env.EXPO_PUBLIC_GROQ_API_KEY;
  if (!apiKey) throw new Error("Missing EXPO_PUBLIC_GROQ_API_KEY in .env");

  const prompt = `You are a helpful assistant that extracts and formats information from Instagram reel captions.
If the caption is for a recipe, format it as a clean step-by-step recipe with ingredients.
If it is a workout, format it as a structured routine with sets and reps.
If it is something else, summarize the key points clearly.
Keep it concise and do not add any conversational filler. Just the summary.

Caption:
${caption}`;

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 500,
    }),
  });
  if (!res.ok) throw new Error(`Summary service error (${res.status})`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

/** Resize an image file to a small JPEG data URI (Firestore docs max out at 1 MB). */
export function imageFileToDataUri(file: File, maxWidth = 720, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image"));
    };
    img.src = url;
  });
}
