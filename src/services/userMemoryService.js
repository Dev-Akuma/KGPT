import { supabase } from './supabase';

export const EMPTY_MEMORY = {
  core_essence: {
    name: '',
    age: '',
    core_values: [],
    life_goals: [],
    major_past_traumas: [],
  },
  ecosystem: [],
  shadow_work: {
    recurring_anxieties: [],
    recurring_fears: [],
    insecurities: [],
    inferiority_triggers: [],
  },
  daily_routine: {
    current_projects: [],
    daily_habits: [],
    health_status: [],
    current_focus: [],
  },
  ephemeral: { fragments: [] },
  traits: [],
  habits: [],
  concerns: [],
  goals: [],
  archetypes: [],
  communication_style: '',
  insights: [],
  memoryEnabled: true,
  updatedAt: null,
};

const SECTION_PREDICATES = {
  traits: 'core_essence.core_values',
  habits: 'daily_routine.daily_habits',
  concerns: 'shadow_work.recurring_anxieties',
  goals: 'core_essence.life_goals',
  archetypes: 'archetypes',
  insights: 'ephemeral.fragments',
};

const PREDICATE_SECTIONS = Object.fromEntries(
  Object.entries(SECTION_PREDICATES).map(([section, predicate]) => [predicate, section]),
);

const MEMORY_TYPES = {
  traits: 'identity',
  habits: 'routine',
  concerns: 'pattern',
  goals: 'goal',
  archetypes: 'pattern',
  insights: 'temporary_context',
};

function normalizeProfile(profile, assertions) {
  const memory = {
    ...EMPTY_MEMORY,
    core_essence: {
      name: '',
      age: '',
      core_values: [],
      life_goals: [],
      major_past_traumas: [],
    },
    ecosystem: [],
    shadow_work: {
      recurring_anxieties: [],
      recurring_fears: [],
      insecurities: [],
      inferiority_triggers: [],
    },
    daily_routine: {
      current_projects: [],
      daily_habits: [],
      health_status: [],
      current_focus: [],
    },
    ephemeral: { fragments: [] },
    traits: [],
    habits: [],
    concerns: [],
    goals: [],
    archetypes: [],
    insights: [],
    memoryEnabled: profile?.memory_enabled !== false,
    updatedAt: profile?.updated_at || null,
  };

  for (const assertion of assertions) {
    if (assertion.status !== 'active') {
      continue;
    }

    const section = PREDICATE_SECTIONS[assertion.predicate];
    const value = typeof assertion.object_value?.text === 'string'
      ? assertion.object_value.text.trim()
      : '';
    if (!section || !value) {
      continue;
    }

    if (!memory[section].includes(value)) {
      memory[section].push(value);
    }

    const path = assertion.predicate.split('.');
    if (path.length === 2 && Array.isArray(memory[path[0]]?.[path[1]])) {
      const target = memory[path[0]][path[1]];
      if (!target.includes(value)) {
        target.push(value);
      }
    }
  }

  memory.traits = [...memory.core_essence.core_values];
  memory.habits = [...memory.daily_routine.daily_habits];
  memory.concerns = [
    ...memory.shadow_work.recurring_anxieties,
    ...memory.shadow_work.recurring_fears,
    ...memory.shadow_work.insecurities,
    ...memory.shadow_work.inferiority_triggers,
  ];
  memory.goals = [
    ...memory.core_essence.life_goals,
    ...memory.daily_routine.current_projects,
    ...memory.daily_routine.current_focus,
  ];
  memory.insights = [...memory.ephemeral.fragments];

  return memory;
}

async function loadMemory(userId) {
  const [profileResult, assertionResult] = await Promise.all([
    supabase.from('profiles').select('memory_enabled, updated_at').eq('id', userId).maybeSingle(),
    supabase
      .from('memory_assertions')
      .select('id, predicate, object_value, status')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('updated_at', { ascending: false }),
  ]);

  if (profileResult.error) {
    throw profileResult.error;
  }
  if (assertionResult.error) {
    throw assertionResult.error;
  }

  return normalizeProfile(profileResult.data, assertionResult.data || []);
}

export function subscribeToUserMemory(userId, onData, onError) {
  let active = true;
  let refreshQueued = false;
  let refreshRequested = false;

  const refresh = async () => {
    if (!active) {
      return;
    }
    if (refreshQueued) {
      refreshRequested = true;
      return;
    }

    refreshQueued = true;
    try {
      const memory = await loadMemory(userId);
      if (active) {
        onData(memory);
      }
    } catch (error) {
      if (active) {
        onError(error);
      }
    } finally {
      refreshQueued = false;
      if (refreshRequested && active) {
        refreshRequested = false;
        refresh();
      }
    }
  };

  const channel = supabase
    .channel(`profile-memory:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` },
      refresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'memory_assertions', filter: `user_id=eq.${userId}` },
      refresh,
    )
    .subscribe((status, error) => {
      if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
        onError(error || new Error(`Memory updates failed: ${status}`));
      }
    });

  refresh();

  return () => {
    active = false;
    supabase.removeChannel(channel);
  };
}

async function getUserEntityId(userId) {
  const { data: existingEntity, error: lookupError } = await supabase
    .from('memory_entities')
    .select('id')
    .eq('user_id', userId)
    .eq('entity_type', 'user')
    .maybeSingle();

  if (lookupError) {
    throw lookupError;
  }
  if (existingEntity) {
    return existingEntity.id;
  }

  const { data, error } = await supabase
    .from('memory_entities')
    .insert({ user_id: userId, entity_type: 'user', display_name: 'You' })
    .select('id')
    .single();

  if (error) {
    throw error;
  }
  return data.id;
}

export async function addManualMemoryItem(userId, section, value) {
  const predicate = SECTION_PREDICATES[section];
  const cleanValue = `${value || ''}`.trim();
  if (!predicate || !cleanValue) {
    return;
  }

  const { data: duplicate, error: duplicateError } = await supabase
    .from('memory_assertions')
    .select('id')
    .eq('user_id', userId)
    .eq('predicate', predicate)
    .eq('status', 'active')
    .eq('object_value->>text', cleanValue)
    .limit(1)
    .maybeSingle();

  if (duplicateError) {
    throw duplicateError;
  }
  if (duplicate) {
    return;
  }

  const sensitive = section === 'concerns';
  const consentedAt = sensitive ? new Date().toISOString() : null;
  const subjectEntityId = await getUserEntityId(userId);
  const { data: assertion, error } = await supabase
    .from('memory_assertions')
    .insert({
      user_id: userId,
      subject_entity_id: subjectEntityId,
      predicate,
      object_value: { text: cleanValue },
      memory_type: MEMORY_TYPES[section],
      scope: 'global',
      status: 'active',
      sensitivity: sensitive ? 'sensitive' : 'ordinary',
      consented_at: consentedAt,
    })
    .select('id')
    .single();

  if (error) {
    throw error;
  }

  const { error: evidenceError } = await supabase.from('memory_evidence').insert({
    user_id: userId,
    assertion_id: assertion.id,
    evidence_kind: 'manual',
    source_state: 'unavailable',
    source_excerpt: cleanValue.slice(0, 500),
  });

  if (evidenceError) {
    const { error: rollbackError } = await supabase
      .from('memory_assertions')
      .delete()
      .eq('id', assertion.id)
      .eq('user_id', userId);

    if (rollbackError) {
      console.error('Unable to roll back memory assertion after evidence write failed:', rollbackError);
    }
    throw evidenceError;
  }
}

export async function removeMemoryItem(userId, section, value) {
  const predicate = SECTION_PREDICATES[section];
  if (!predicate) {
    return;
  }

  const { data, error } = await supabase
    .from('memory_assertions')
    .select('id, object_value, created_at')
    .eq('user_id', userId)
    .eq('predicate', predicate)
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  const target = `${value || ''}`.trim().toLowerCase();
  const assertion = data.find(
    (entry) => `${entry.object_value?.text || ''}`.trim().toLowerCase() === target,
  );
  if (!assertion) {
    return;
  }

  const { error: updateError } = await supabase
    .from('memory_assertions')
    .update({ status: 'retracted', valid_until: new Date().toISOString() })
    .eq('id', assertion.id)
    .eq('user_id', userId);

  if (updateError) {
    throw updateError;
  }
}

export async function clearUserMemory(userId) {
  const { error } = await supabase
    .from('memory_assertions')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function setMemoryLearningEnabled(userId, enabled) {
  const { error } = await supabase
    .from('profiles')
    .update({ memory_enabled: Boolean(enabled) })
    .eq('id', userId);

  if (error) {
    throw error;
  }
}

export function buildUserProfileContext(memory, inputText = '') {
  if (!memory || memory.memoryEnabled === false) {
    return '';
  }

  const text = `${inputText || ''}`.toLowerCase();
  const mentionPeople = /(friend|friends|family|mother|father|mom|dad|brother|sister|partner|wife|husband|boss|coworker|colleague)/i.test(text);
  const mentionConcerns = /(anxious|anxiety|fear|afraid|insecure|inferior|overthink|panic|stress|stressed|sad|overwhelmed|burnout)/i.test(text);
  const mentionRoutine = /(habit|routine|schedule|gym|health|sleep|workout|project|study|career|plan)/i.test(text);
  const mentionRecent = /(today|currently|right now|this week|recently)/i.test(text);

  return [
    memory.core_essence.name ? `Name: ${memory.core_essence.name}` : '',
    memory.core_essence.age ? `Age: ${memory.core_essence.age}` : '',
    memory.traits.length ? `Core values: ${memory.traits.join(', ')}` : '',
    memory.goals.length ? `Goals and projects: ${memory.goals.join(', ')}` : '',
    mentionConcerns && memory.concerns.length ? `Concerns: ${memory.concerns.join(', ')}` : '',
    mentionRoutine && memory.habits.length ? `Habits: ${memory.habits.join(', ')}` : '',
    mentionPeople && memory.ecosystem.length
      ? `Important people: ${memory.ecosystem.map((person) => person.name).join(', ')}`
      : '',
    memory.archetypes.length ? `Patterns: ${memory.archetypes.join(', ')}` : '',
    memory.communication_style ? `Communication style: ${memory.communication_style}` : '',
    mentionRecent && memory.insights.length ? `Recent context: ${memory.insights.join(', ')}` : '',
  ].filter(Boolean).join('\n');
}
