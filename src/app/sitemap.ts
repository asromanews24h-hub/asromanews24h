import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";
export const revalidate = 3600;
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const base=process.env.NEXT_PUBLIC_SITE_URL??"http://localhost:3000";const supabase=createPublicClient();
 const {data}=await supabase.from("posts").select("slug,updated_at,published_at").eq("status","published");
 return [{url:base,lastModified:new Date()},...(data??[]).map(p=>({url:`${base}/notizie/${p.slug}`,lastModified:new Date(p.updated_at??p.published_at??Date.now())}))];
}
