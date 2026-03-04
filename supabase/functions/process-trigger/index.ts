import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )
    
    // Check Pipeline Lock
    const { data: stateData, error: stateError } = await supabaseClient
      .from('pipeline_state')
      .select('is_running')
      .eq('id', 1)
      .single()

    if (stateError) {
      console.error("Error reading pipeline state:", stateError)
      throw new Error("Could not verify pipeline state lock.")
    }

    if (stateData && stateData.is_running) {
      console.log("Pipeline is already running. Aborting trigger.")
      return new Response(JSON.stringify({ status: "skipped", message: "Pipeline already running." }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // Trigger Python Backend
    const backendUrl = Deno.env.get('PYTHON_BACKEND_URL') || 'http://localhost:8000/run-pipeline'
    const pipelineSecret = Deno.env.get('PIPELINE_SECRET')

    if (!pipelineSecret) {
      console.warn("PIPELINE_SECRET is not set in environment variables.")
    }

    console.log(`Triggering pipeline at ${backendUrl}`)
    
    // Fire and forget (or await briefly to ensure accepted)
    const triggerRes = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Pipeline-Secret': pipelineSecret || ''
      },
      body: JSON.stringify({ run_mode: "scheduled" })
    })

    if (!triggerRes.ok) {
        const txt = await triggerRes.text()
        console.error(`Backend Trigger Failed (${triggerRes.status}):`, txt)
        throw new Error(`Pipeline backend rejected trigger: ${triggerRes.status}`)
    }

    const resJson = await triggerRes.json()

    return new Response(JSON.stringify({ status: "success", backend_response: resJson }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error("Trigger Error:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
