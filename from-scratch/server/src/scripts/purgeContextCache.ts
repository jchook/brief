import { ai } from "../methods/refinanceOrder/ai";

/**
 * Purges all Gemini context caches created by refinanceOrder processing.
 * 
 * The refinanceOrder function creates temporary caches for document processing
 * with a 300-second TTL. While these caches should expire automatically,
 * this script can be used to manually clear all caches if needed.
 */
export async function purgeContextCache(): Promise<void> {
  try {
    console.log("Fetching all cached contents...");
    
    // List all cached contents using the Pager API
    const cachesPager = await ai.caches.list();
    const caches = [];
    
    // Iterate through the pager to collect all cached contents
    for await (const cache of cachesPager) {
      caches.push(cache);
    }
    
    if (caches.length === 0) {
      console.log("No cached contents found.");
      return;
    }
    
    console.log(`Found ${caches.length} cached content(s).`);
    
    // Delete all caches
    const deletePromises = caches.map(async (cache) => {
      if (!cache.name) {
        console.warn("Skipping cache with no name:", cache);
        return;
      }
      
      try {
        await ai.caches.delete({ name: cache.name });
        console.log(`Deleted cache: ${cache.name} (${cache.displayName || "no display name"})`);
      } catch (error) {
        console.error(`Failed to delete cache ${cache.name}:`, error);
      }
    });
    
    await Promise.all(deletePromises);
    console.log("Cache purge completed.");
    
  } catch (error) {
    console.error("Error during cache purge:", error);
    throw error;
  }
}

// Allow script to be run directly
if (require.main === module) {
  purgeContextCache()
    .then(() => {
      console.log("Successfully purged all context caches.");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Failed to purge context caches:", error);
      process.exit(1);
    });
}