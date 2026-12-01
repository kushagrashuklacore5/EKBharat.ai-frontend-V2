'use strict';

/**
 * toolSchemas.js (Optimized Lean Schemas for Groq TPM Limits)
 * OpenAI-compatible JSON Schema definitions for Onboarding Agent tools.
 */

const ONBOARDING_TOOL_SCHEMAS = [
  {
    type: 'function',
    function: {
      name: 'inspect_file',
      description: 'Parses spreadsheet to return headers, row count, and sample rows.',
      parameters: {
        type: 'object',
        properties: { fileName: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_schema',
      description: 'Returns supported LMS student fields.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'suggest_mappings',
      description: 'Maps spreadsheet headers to LMS student fields with confidence scores.',
      parameters: {
        type: 'object',
        properties: { fileName: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'heal_records',
      description: 'Normalizes phone numbers, dates, and whitespace.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_custom_fields',
      description: 'Finds unmapped columns that can become custom fields.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'auto_resolve_classrooms',
      description: 'Checks classroom assignments against existing LMS classrooms.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'validate_records',
      description: 'Validates mapped student records against schema rules.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'detect_duplicates',
      description: 'Checks student emails against existing users in the database.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_classrooms',
      description: 'Lists all available classrooms in the database.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_classroom',
      description: 'Creates a classroom in the database.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          grade: { type: 'string' },
          section: { type: 'string' },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_execution_plan',
      description: 'Synthesizes mapping and validation into a final staged import plan.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'execute_import',
      description: 'Executes approved student onboarding into database. REQUIRES PRIOR USER APPROVAL.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_report',
      description: 'Generates final onboarding summary report.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'preview_students',
      description: 'Previews sample mapped students before import.',
      parameters: {
        type: 'object',
        properties: { limit: { type: 'integer' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_session_status',
      description: 'Gets current session state and mapping status.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_students',
      description: 'Searches database for existing students by name or email.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_mapping_decision',
      description: 'Updates column mapping decisions.',
      parameters: {
        type: 'object',
        properties: {
          decisions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                columnIndex: { type: 'integer' },
                sourceColumn: { type: 'string' },
                action: { type: 'string', enum: ['map', 'skip', 'create_custom_field', 'remove'] },
                targetField: { type: 'string' },
                customFieldLabel: { type: 'string' },
                customFieldType: { type: 'string' },
              },
              required: ['action'],
            },
          },
        },
        required: ['decisions'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'undo_mapping',
      description: 'Reverts last column mapping change.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'auto_map_remaining',
      description: 'Auto-maps remaining unmapped columns against existing custom fields/aliases.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'selective_map',
      description: 'Maps or creates fields for only designated columns, leaving all other columns untouched. Accepts column names, 1-based column indices, or 1-based unmapped column ordinals.',
      parameters: {
        type: 'object',
        properties: {
          unmappedIndices: { type: 'array', items: { type: 'integer' }, description: '1-based ordinal indices among unmapped columns (e.g. [2, 4] for 2nd and 4th unmapped column, -1 for last).' },
          columnIndices: { type: 'array', items: { type: 'integer' }, description: '1-based indices of columns across all spreadsheet columns (-1 for last).' },
          columnNames: { type: 'array', items: { type: 'string' }, description: 'Names of columns to selectively map.' },
          columns: { type: 'array', items: { type: 'string' }, description: 'Names or indices of columns to selectively map.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'skip_remaining_columns',
      description: 'Marks remaining unmapped columns as skipped.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_unmapped_columns',
      description: 'Returns spreadsheet columns that need attention.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_custom_field',
      description: 'Creates a custom field in LMS and maps the source column to it.',
      parameters: {
        type: 'object',
        properties: {
          sourceColumn: { type: 'string' },
          label: { type: 'string' },
          type: { type: 'string', enum: ['text', 'number', 'date', 'boolean'] },
        },
        required: ['sourceColumn'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'resolve_all_unmapped',
      description: 'Maps existing custom fields and creates new custom fields for remaining columns.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'batch_create_custom_fields',
      description: 'Creates multiple custom fields for listed columns, identified by name and/or index.',
      parameters: {
        type: 'object',
        properties: {
          columnNames: { type: 'array', items: { type: 'string' }, description: 'Names of columns to create custom fields for.' },
          columnIndices: { type: 'array', items: { type: 'integer' }, description: 'Zero-based or one-based indices of columns to create custom fields for.' },
          columns: { type: 'array', items: { type: 'string' }, description: 'Names or indices of columns to create custom fields for.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'updateMapping_decision',
      description: 'Alias of update_mapping_decision.',
      parameters: {
        type: 'object',
        properties: {
          decisions: { type: 'array', items: { type: 'object' } },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'validate_record',
      description: 'Alias of validate_records.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'heal_record',
      description: 'Alias of heal_records.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'detect_duplicate',
      description: 'Alias of detect_duplicates.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_classroom',
      description: 'Alias of list_classrooms.',
      parameters: { type: 'object', properties: {} },
    },
  },
];

module.exports = {
  ONBOARDING_TOOL_SCHEMAS,
};
