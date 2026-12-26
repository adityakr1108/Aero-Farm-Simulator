package main

func taskResponseFormat() map[string]any {
	return map[string]any{
		"type": "json_schema",
		"json_schema": map[string]any{
			"type": "object", "required": []string{"tasks"},
			"properties": map[string]any{
				"tasks": map[string]any{"type": "array", "items": map[string]any{
					"type": "object", "required": []string{"day_offset", "title", "description"},
					"properties": map[string]any{
						"day_offset":  map[string]string{"type": "integer"},
						"title":       map[string]string{"type": "string"},
						"description": map[string]string{"type": "string"},
					},
				}},
			},
		},
	}
}
